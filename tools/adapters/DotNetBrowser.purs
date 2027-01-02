module DotNetBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List (List(..))
import Data.List as List
import Data.Map as Map
import Data.Maybe (Maybe(..))
import Data.Newtype (unwrap)
import Data.Set as Set
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Ref as Ref
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann, Ident(..), Module(..), ModuleName(..), Qualified(..))
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics (EvalRef(..), InlineDirectiveMap)
import PureScript.Backend.Optimizer.Semantics.Foreign (coreForeignSemantics)
import Sharpurs.CsCodeGen.Module (translateModule)
import Sharpurs.CsCodeGen.Types (buildProgramInfo, emptyRecordRegistry)
import Sharpurs.CsFfi (CsLoadedFfi)
import Sharpurs.CsNames (csFsharpFfiModule)
import Sharpurs.Opt.ThunkFusion as ThunkFusion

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

foreign import registerDotNetBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult)
  -> Effect Unit

qRef :: String -> String -> EvalRef
qRef mn id_ = EvalExtern (Qualified (Just (ModuleName mn)) (Ident id_))

directivesToClear :: Array EvalRef
directivesToClear =
  [ qRef "Data.Eq" "eqArray"
  , qRef "Effect.Exception" "try"
  , qRef "Data.List" "filter"
  , qRef "Data.List" "reverse"
  , qRef "Data.List" "zipWith"
  , qRef "Data.List.Types" "listMap"
  , qRef "Data.List.Types" "foldableList"
  , qRef "Foreign.Object" "filter"
  , qRef "Foreign.Object" "filterWithKey"
  , qRef "Data.Eq.Generic" "genericEq"
  , qRef "Data.Eq.Generic" "genericEqSum"
  , qRef "Data.Eq.Generic" "genericEqConstructor"
  , qRef "Data.Eq.Generic" "genericEqProduct"
  , qRef "Data.Eq.Generic" "genericEqArgument"
  , qRef "Data.Eq.Generic" "genericEqNoArguments"
  , qRef "Data.Ord.Generic" "genericCompare"
  , qRef "Data.Ord.Generic" "genericOrdSum"
  , qRef "Data.Ord.Generic" "genericOrdConstructor"
  , qRef "Data.Ord.Generic" "genericOrdProduct"
  , qRef "Data.Ord.Generic" "genericOrdArgument"
  , qRef "Data.Ord.Generic" "genericOrdNoArguments"
  , qRef "Data.Show.Generic" "genericShow"
  , qRef "Data.Show.Generic" "genericShowSum"
  , qRef "Data.Show.Generic" "genericShowConstructor"
  , qRef "Data.Show.Generic" "genericShowArgsProduct"
  , qRef "Data.Show.Generic" "genericShowArgsArgument"
  , qRef "Data.Show.Generic" "genericShowArgsNoArguments"
  , qRef "Data.Show" "showRecord"
  , qRef "Data.Show" "showRecordFieldsCons"
  , qRef "Data.Show" "showRecordFieldsConsNil"
  , qRef "Data.Show" "showRecordFieldsNil"
  ]

sharpursOverrideDirectives :: String
sharpursOverrideDirectives =
  """
  Control.Semigroupoid.composeFlipped arity=1

  Data.Eq.eqArray arity=1

  Data.Eq.Generic.genericEq arity=1
  Data.Eq.Generic.genericEq' arity=1
  Data.Eq.Generic.genericEqSum.genericEq' arity=2
  Data.Eq.Generic.genericEqProduct.genericEq' arity=2
  Data.Eq.Generic.genericEqConstructor.genericEq' arity=1
  Data.Eq.Generic.genericEqArgument.genericEq' arity=1
  Data.Eq.Generic.genericEqNoArguments.genericEq' always

  Data.Ord.Generic.genericCompare arity=1
  Data.Ord.Generic.genericCompare' arity=1
  Data.Ord.Generic.genericOrdSum.genericCompare' arity=2
  Data.Ord.Generic.genericOrdProduct.genericCompare' arity=2
  Data.Ord.Generic.genericOrdConstructor.genericCompare' arity=1
  Data.Ord.Generic.genericOrdArgument.genericCompare' arity=1
  Data.Ord.Generic.genericOrdNoArguments.genericCompare' always

  Data.Show.Generic.genericShow arity=1
  Data.Show.Generic.genericShow' arity=1
  Data.Show.Generic.genericShowArgs arity=1
  Data.Show.Generic.genericShowSum.genericShow' arity=2
  Data.Show.Generic.genericShowConstructor.genericShow' arity=2
  Data.Show.Generic.genericShowArgsProduct.genericShowArgs arity=2
  Data.Show.Generic.genericShowArgsArgument.genericShowArgs arity=1
  Data.Show.Generic.genericShowArgsNoArguments.genericShowArgs always

  Data.Show.showRecord arity=3
  Data.Show.showRecordFieldsConsNil arity=2
  Data.Show.showRecordFieldsCons arity=3

  Effect.Ref.new arity=1
  Effect.Ref.modify arity=2
  Effect.Ref.modify_ arity=2
  Effect.Ref.modify' arity=2

  Data.Map.Internal.lookup arity=1
  Data.Map.Internal.member arity=1
  Data.Map.Internal.insert arity=1
  Data.Map.Internal.insertWith arity=2
  Data.Map.Internal.delete arity=1
  Data.Map.Internal.alter arity=2
  Data.Map.Internal.update arity=2
  Data.Map.Internal.unionWith arity=2
  Data.Map.Internal.union arity=1
  Data.Map.Internal.intersectionWith arity=2
  Data.Map.Internal.intersection arity=1
  Data.Map.Internal.difference arity=1
  Data.Map.Internal.fromFoldable arity=2
  Data.Map.Internal.fromFoldableWith arity=2
  Data.Set.member arity=1
  Data.Set.insert arity=1
  Data.Set.delete arity=1
  Data.Set.union arity=1
  Data.Set.intersection arity=1
  Data.Set.difference arity=1
  Data.Set.fromFoldable arity=2

  Data.Array.index arity=2
  Data.Array.sortWith arity=2
  Data.String.CodeUnits.charAt arity=2

  Foreign.Object.traversableObject never
  Foreign.Object.traversableWithIndexObject never

  Data.Either.bindEither.bind arity=2
  Data.Either.functorEither.map arity=1
  Data.Bifunctor.lmap arity=2
  Data.Traversable.sequence arity=2
  Data.TraversableWithIndex.traverseWithIndex arity=2
  """

sharpursDirectives :: InlineDirectiveMap
sharpursDirectives =
  let
    base = (parseDirectiveFile defaultDirectives).directives
    cleaned = foldl (flip Map.delete) base directivesToClear
    overrides = (parseDirectiveFile sharpursOverrideDirectives).directives
  in
    Map.union overrides cleaned

emptyLoadedFfi :: Module Ann -> CsLoadedFfi
emptyLoadedFfi (Module src) =
  let modName = unwrap src.name
  in
    { ffiCs: Nothing
    , ffiFs: Nothing
    , csNamespace: modName
    , csClass: "FFI"
    , csDecls: Map.empty
    , fsModule: csFsharpFfiModule modName
    , fsDecls: Map.empty
    , foreignTypes: src.foreign
    }

decodeEntries :: Array CoreFnEntry -> Either String (Array (Module Ann))
decodeEntries = traverse decodeOne
  where
  decodeOne entry = case parseModule entry.json of
    Left err -> Left ("CoreFn decode error in " <> entry.modName <> ": " <> err)
    Right mod -> Right mod

compileDotNet :: Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult
compileDotNet corefnEntries _foreignEntries mainModule _opts =
  let
    filename = mainModule <> ".cs"
  in
    case decodeEntries corefnEntries of
      Left err ->
        pure { ok: false, error: err, filename, code: "", runnableBundle: "" }
      Right decodedMods -> do
        let sorted = sortModules (List.fromFoldable decodedMods)
        builtRef <- Ref.new (Nil :: List { source :: Module Ann, optimized :: BackendModule })
        buildModules
          { directives: sharpursDirectives
          , rewriteLimit: 10000
          , analyzeCustom: \_ _ -> Nothing
          , foreignSemantics: coreForeignSemantics
          , traceIdents: Set.empty
          , onPrepareModule: \_ m -> pure m
          , onSkipModule: \_ _ -> pure Nothing
          , onCodegenModule: \_ source optimized _ ->
              Ref.modify_ (Cons { source, optimized }) builtRef
          }
          sorted
        builtMods <- Array.reverse <<< Array.fromFoldable <$> Ref.read builtRef
        let
          entries = map
            (\m ->
              { source: m.source
              , optimized: ThunkFusion.optimizeThunkProducers m.optimized
              , ffi: emptyLoadedFfi m.source
              }
            )
            builtMods
          program = buildProgramInfo false entries
        case Array.find (\e -> unwrap e.optimized.name == mainModule) entries of
          Nothing ->
            pure { ok: false, error: "Target module not found: " <> mainModule, filename, code: "", runnableBundle: "" }
          Just target ->
            let
              res = translateModule false program emptyRecordRegistry target.optimized target.ffi
            in
              pure
                { ok: true
                , error: ""
                , filename
                , code: res.csSource
                , runnableBundle: ""
                }

main :: Effect Unit
main = registerDotNetBackend compileDotNet
