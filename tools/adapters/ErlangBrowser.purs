module ErlangBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List (List(..))
import Data.List as List
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..), fromMaybe, maybe)
import Data.Set as Set
import Data.String as String
import Data.Traversable (traverse)
import Data.Tuple (Tuple(..))
import Dodo as Dodo
import Effect (Effect)
import Effect.Ref as Ref
import PureScript.Backend.Erl.Convert (Mode(..), codegenModule, initAcrossModules, prepareCodegenModule)
import PureScript.Backend.Erl.Convert.Common (erlModuleNamePs)
import PureScript.Backend.Erl.Convert.Foreign (mkConverters)
import PureScript.Backend.Erl.Foreign (fullForeignSemantics)
import PureScript.Backend.Erl.Foreign.Analyze (analyzeCustom)
import PureScript.Backend.Erl.Parser (ForeignDecls, parseFile)
import PureScript.Backend.Erl.Printer as ErlPrinter
import PureScript.Backend.Erl.QIMap as QIMap
import PureScript.Backend.Erl.Syntax (ErlModule)
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.CoreFn (Ann, Bind(..), Binding(..), DataConstructor, DataDecl, Expr(..), ExprType(..), Ident(..), Module(..), ModuleName(..), ProperName(..), importName)
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)

foreign import data CompileOpts :: Type

type CoreFnEntry =
  { modName :: String
  , json :: String
  }

type ForeignEntry =
  { modName :: String
  , source :: String
  }

type CompileResult =
  { ok :: Boolean
  , error :: String
  , filename :: String
  , code :: String
  , runnableBundle :: String
  }

foreign import registerErlangBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult)
  -> Effect Unit

moreDirectives :: String
moreDirectives = """
Stetson.HandlerProxy.provide arity=1
Stetson.HandlerProxy.accept arity=1
-- Allows us to optimize it specifically
Control.Applicative.when arity=3
"""

ensureDataDecls :: Module Ann -> Module Ann
ensureDataDecls m@(Module mod)
  | not (Array.null mod.dataDecls) = m
  | otherwise =
      let
        addBind acc = case _ of
          NonRec binding -> addBinding acc binding
          Rec bindings -> Array.foldl addBinding acc bindings
        addBinding acc (Binding _ _ expr) = case expr of
          ExprConstructor _ (ProperName tyName) (Ident ctorName) fields ->
            let
              ctor :: DataConstructor
              ctor = { name: ctorName, fields: map (const Any) fields }
            in
              Map.alter (Just <<< maybe [ ctor ] (\xs -> Array.snoc xs ctor)) tyName acc
          _ -> acc
        grouped = Array.foldl addBind Map.empty mod.decls
        decls :: Array DataDecl
        decls =
          Map.toUnfoldable grouped <#> \(Tuple name constructors) ->
            { name, vars: [], constructors }
      in
        Module (mod { dataDecls = decls })

pruneReachable :: ModuleName -> Array (Module Ann) -> Array (Module Ann)
pruneReachable target mods =
  let
    byName = Map.fromFoldable (mods <#> \m@(Module { name }) -> Tuple name m)
    go visited = case _ of
      Nil -> visited
      Cons modName rest ->
        if Set.member modName visited then
          go visited rest
        else
          case Map.lookup modName byName of
            Nothing -> go visited rest
            Just (Module { imports }) ->
              let
                nextQueue = foldl (\acc imp -> Cons (importName imp) acc) rest imports
              in
                go (Set.insert modName visited) nextQueue
    reachable = go Set.empty (Cons target Nil)
  in
    Array.filter (\(Module { name }) -> Set.member name reachable) mods

failResult :: String -> CompileResult
failResult err =
  { ok: false
  , error: err
  , filename: ""
  , code: ""
  , runnableBundle: ""
  }

parseForeignMap :: Array ForeignEntry -> Map ModuleName ForeignDecls
parseForeignMap = Array.foldl step Map.empty
  where
  step acc { modName, source } =
    if String.contains (String.Pattern "-export") source
      || String.contains (String.Pattern "-purs_ignore_exports") source then
      case parseFile source of
        Right parsed -> Map.insert (ModuleName modName) parsed acc
        Left _ -> acc
    else
      acc

main :: Effect Unit
main = do
  let
    customEval = fullForeignSemantics []
    qustomEval = QIMap.fromMap customEval
    customCodegen = mkConverters []
    customAnalysis = []
    allDirectives = String.joinWith "\n" [ defaultDirectives, moreDirectives ]
    { directives } = parseDirectiveFile allDirectives
    customCfg =
      { customEval: qustomEval
      , customCodegen
      , customAnalysis
      }

    compile :: Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult
    compile corefnEntries foreignEntries mainModule _opts = do
      let
        decodedE = traverse
          (\entry -> case parseModule entry.json of
            Left err -> Left (entry.modName <> ": " <> err)
            Right mod -> Right (ensureDataDecls mod)
          )
          corefnEntries
      case decodedE of
        Left err -> pure (failResult err)
        Right decodedMods -> do
          let
            targetModName = ModuleName mainModule
            reachableMods = pruneReachable targetModName decodedMods
          if Array.null reachableMods then
            pure (failResult ("Main module not found: " <> mainModule))
          else do
            let
              sortedMods = sortModules (List.fromFoldable reachableMods)
              foreignMap = parseForeignMap foreignEntries
            rollingRef <- Ref.new initAcrossModules
            resultErlRef <- Ref.new (Nothing :: Maybe ErlModule)

            let
              onCodegenModule _ (Module { name: modName }) backend _ = do
                let foreigns = fromMaybe mempty (Map.lookup modName foreignMap)
                prevConventions <- Ref.read rollingRef
                if modName == targetModName then do
                  let Tuple erlMod nextConventions = codegenModule customCfg NoDebug backend foreigns prevConventions
                  Ref.write nextConventions rollingRef
                  Ref.write (Just erlMod) resultErlRef
                else do
                  let Tuple _ nextConventions = prepareCodegenModule customCfg NoDebug backend foreigns prevConventions
                  Ref.write nextConventions rollingRef

              buildOpts =
                { directives
                , analyzeCustom: analyzeCustom customAnalysis
                , foreignSemantics: customEval
                , traceIdents: Set.empty
                , rewriteLimit: 10_000
                , onPrepareModule: \_ m -> pure m
                , onSkipModule: \_ _ -> pure Nothing
                , onCodegenModule
                }

            buildModules buildOpts sortedMods
            mbErlMod <- Ref.read resultErlRef
            case mbErlMod of
              Nothing ->
                pure (failResult ("Main module was not emitted: " <> mainModule))
              Just erlMod ->
                pure
                  { ok: true
                  , error: ""
                  , filename: erlModuleNamePs targetModName <> ".erl"
                  , code: Dodo.print Dodo.plainText Dodo.twoSpaces (ErlPrinter.printModule erlMod)
                  , runnableBundle: ""
                  }

  registerErlangBackend compile
