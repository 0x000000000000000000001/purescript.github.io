module JsBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List as List
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..))
import Data.Set as Set
import Data.String as String
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Ref as Ref
import Purjs.Budget as Budget
import Purjs.CodeGen.Convert
  ( CtorMetaMap
  , FnArityMap
  , FnConv(..)
  , codegenModule
  , defaultCodegenOptions
  , extractModuleCtors
  )
import Purjs.CodeGen.Foreign (jsForeignSemantics)
import Purjs.Foreign.Contracts (verifyContracts)
import Purjs.Foreign.PureFfi (extractPureFfiRules)
import Purjs.JsAst (JsModule)
import Purjs.JsAst.Names (escapeModuleIdent)
import Purjs.Printer as Printer
import Purjs.TastPass.Pipeline as TastPass
import Purjs.TastPass.StaticSpec.Support (StaticDicts)
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann, Ident(..), Module(..), ModuleName(..), Qualified(..))
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics (EvalRef(..), InlineDirectiveMap)

type CoreFnEntry =
  { modName :: String
  , json :: String
  }

type ForeignEntry =
  { modName :: String
  , source :: String
  }

type CompileOpts =
  { wgslStage :: String
  , wgslEntry :: String
  , wgslParams :: String
  , wgslItem :: String
  }

type BackendResult =
  { ok :: Boolean
  , error :: String
  , filename :: String
  , code :: String
  , runnableBundle :: String
  }

foreign import registerJsBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect BackendResult)
  -> Effect Unit

q :: String -> String -> EvalRef
q mn id = EvalExtern (Qualified (Just (ModuleName mn)) (Ident id))

directivesToClear :: Array EvalRef
directivesToClear =
  [ q "Data.Eq" "eqArray"
  , q "Data.Foldable" "foldM"
  , q "Control.Monad.Rec.Class" "monadRecEither"
  , q "Control.Monad.Rec.Class" "monadRecMaybe"
  , q "Control.Monad.Rec.Class" "monadRecIdentity"
  , q "Effect.Exception" "try"
  , q "Data.List" "filter"
  , q "Data.List" "reverse"
  , q "Data.List" "zipWith"
  , q "Data.List.Types" "listMap"
  , q "Data.List.Types" "foldableList"
  , q "Foreign.Object" "filter"
  , q "Foreign.Object" "filterWithKey"
  ]

purjsOverrideDirectives :: String
purjsOverrideDirectives =
  """
  Control.Semigroupoid.composeFlipped arity=1

  Data.Eq.eqArray arity=1

  Effect.Ref.new arity=1
  Effect.Ref.modify arity=2
  Effect.Ref.modify_ arity=2
  Effect.Ref.modify' arity=2

  Control.Monad.Rec.Class.tailRecM arity=1

  Data.Map.Internal.lookup arity=1
  Data.Map.Internal.member arity=1
  Data.Map.Internal.insert arity=1
  Data.Map.Internal.insertWith arity=1
  Data.Map.Internal.delete arity=1
  Data.Map.Internal.update arity=1
  Data.Map.Internal.fromFoldable arity=2
  Data.Map.Internal.fromFoldableWith arity=2
  Data.Set.member arity=1
  Data.Set.insert arity=1
  Data.Set.delete arity=1
  Data.Set.fromFoldable arity=2

  Foreign.Object.traversableObject never
  Foreign.Object.traversableWithIndexObject never

  Data.Either.bindEither.bind arity=2
  Data.Either.functorEither.map arity=1
  Data.Bifunctor.lmap arity=2
  Data.Traversable.sequence arity=2
  Data.TraversableWithIndex.traverseWithIndex arity=2
  """

purjsDirectives :: InlineDirectiveMap
purjsDirectives =
  let
    base = (parseDirectiveFile defaultDirectives).directives
    cleaned = foldl (flip Map.delete) base directivesToClear
    overrides = (parseDirectiveFile purjsOverrideDirectives).directives
  in
    Map.union overrides cleaned

failResult :: String -> BackendResult
failResult err =
  { ok: false
  , error: err
  , filename: ""
  , code: ""
  , runnableBundle: ""
  }

convToArity :: FnConv -> Int
convToArity = case _ of
  FnPureUncurried n -> n
  FnEffectDirect n -> n + 1

type AccumState =
  { ctors :: CtorMetaMap
  , arities :: FnArityMap
  , pureArities :: Map (Qualified Ident) Int
  , dicts :: StaticDicts
  , jsMods :: Array JsModule
  }

decodeCoreFnEntry :: CoreFnEntry -> Either String (Module Ann)
decodeCoreFnEntry entry = case parseModule entry.json of
  Left err -> Left ("Failed to decode CoreFn for " <> entry.modName <> ": " <> err)
  Right mod -> Right mod

compileJs
  :: Array CoreFnEntry
  -> Array ForeignEntry
  -> String
  -> CompileOpts
  -> Effect BackendResult
compileJs corefnEntries foreignEntries mainModule _opts = do
  let targetMod = ModuleName mainModule
  case traverse decodeCoreFnEntry corefnEntries of
    Left err -> pure (failResult err)
    Right decodedMods ->
      if not (Array.any (\(Module m) -> m.name == targetMod) decodedMods) then
        pure (failResult ("Main module not found: " <> mainModule))
      else do
        let
          foreignMap :: Map ModuleName String
          foreignMap = foldl
            (\acc e -> Map.insert (ModuleName e.modName) e.source acc)
            Map.empty
            foreignEntries
          verifiedContracts = verifyContracts foreignMap
          pureFfiRules = extractPureFfiRules foreignMap
          sortedMods = sortModules (List.fromFoldable decodedMods)

        backendModsRef <- Ref.new ([] :: Array BackendModule)

        buildModules
          { directives: purjsDirectives
          , rewriteLimit: Budget.defaultRewriteLimit
          , analyzeCustom: \_ _ -> Nothing
          , foreignSemantics: jsForeignSemantics
          , traceIdents: Set.empty
          , onPrepareModule: \_ m -> pure m
          , onSkipModule: \_ _ -> pure Nothing
          , onCodegenModule: \_ _ backendMod _ ->
              Ref.modify_ (\arr -> Array.snoc arr backendMod) backendModsRef
          }
          sortedMods

        backendMods <- Ref.read backendModsRef

        let
          step :: AccumState -> BackendModule -> AccumState
          step acc backendMod =
            let
              tastRes = TastPass.optimizeModule pureFfiRules acc.pureArities acc.dicts backendMod
              optMod = tastRes.module_
              cgOpts = defaultCodegenOptions { devMode = false, privateNames = tastRes.privateNames }
              cgRes = codegenModule cgOpts acc.ctors acc.arities verifiedContracts optMod
              modCtors = extractModuleCtors optMod
            in
              { ctors: Map.union modCtors acc.ctors
              , arities: Map.union cgRes.arities acc.arities
              , pureArities: Map.union (map convToArity cgRes.arities) acc.pureArities
              , dicts: Map.union tastRes.exportedDicts acc.dicts
              , jsMods: Array.snoc acc.jsMods cgRes.jsModule
              }

          compiled = foldl step
            { ctors: Map.empty
            , arities: Map.empty
            , pureArities: Map.empty
            , dicts: Map.empty
            , jsMods: []
            }
            backendMods

        case Array.find (\m -> m.name == targetMod) compiled.jsMods of
          Nothing -> pure (failResult ("Compiled module not found: " <> mainModule))
          Just mainJsMod ->
            let
              code = Printer.printModule mainJsMod
              bundleInputs = map
                (\jm -> { jsModule: jm, foreignSource: Map.lookup jm.name foreignMap })
                compiled.jsMods
              rawBundle = Printer.printBundle targetMod bundleInputs
              modVar = escapeModuleIdent mainModule
              bareCall = "\n\n" <> modVar <> ".main();\n"
              safeCall = "\n\nif (typeof " <> modVar <> ".main === \"function\") { " <> modVar <> ".main(); }\n"
              runnableBundle =
                if String.contains (Pattern bareCall) rawBundle then
                  String.replace (Pattern bareCall) (Replacement safeCall) rawBundle
                else
                  rawBundle
            in
              pure
                { ok: true
                , error: ""
                , filename: mainModule <> ".mjs"
                , code
                , runnableBundle
                }

main :: Effect Unit
main = registerJsBackend compileJs
