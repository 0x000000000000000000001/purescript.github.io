module GoBrowser (main) where

import Prelude

import Data.Either (Either(..))
import Data.List as List
import Data.Map as Map
import Data.Maybe (Maybe(..))
import Data.Newtype (unwrap)
import Data.Set as Set
import Data.Traversable (traverse)
import Data.Tuple (Tuple(..))
import Effect (Effect)
import Effect.Ref as Ref
import Gopurs.Cache.LookupTable as LookupTable
import Gopurs.Codegen.CodeGen as CodeGen
import Gopurs.Codegen.CodegenState (CodegenMetadata)
import Gopurs.Codegen.Monomorphization (monomorphizeModules)
import Gopurs.Metadata.AdtMetadata (buildEnumAdtMetadata, buildFlatSumAdtMetadata, buildPointerAdtMetadata)
import Gopurs.Metadata.ClassMetadata (addClassDataDeclarations, buildClassFields)
import Gopurs.Metadata.ConstructorMetadata (buildConstructorTypes, collectElidedConstructors)
import Gopurs.Metadata.GlobalTypes (buildGlobalTypes)
import Gopurs.Metadata.ReboxMetadata (buildReboxFieldIndex)
import Gopurs.Metadata.SharedRecordLayout (buildRecordShapeDeclarations, collectSharedUsageChunk)
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.CoreFn (Ann, ExprType, Ident(..), Module(..), ModuleName(..), Qualified(..))
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics (EvalRef(..), InlineAccessor(..), InlineDirective(..), InlineDirectiveMap)
import PureScript.Backend.Optimizer.Semantics.Foreign (coreForeignSemantics)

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

foreign import registerGoBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> Effect CompileResult)
  -> Effect Unit

gopursDirectives :: InlineDirectiveMap
gopursDirectives = Map.fromFoldable
  [ neverRef "Control.Monad.Rec.Class" "monadRecEffect"
  , neverRef "Control.Monad.ST.Internal" "monadRecST"
  , neverRef "Data.Traversable" "traversableArray"
  , neverRef "Data.TraversableWithIndex" "traversableWithIndexArray"
  , neverRef "Foreign.Object" "traversableWithIndexObject"
  , neverRef "Foreign.Object" "filter"
  , neverRef "Foreign.Object" "filterWithKey"
  , neverRef "Data.Map.Internal" "lookup"
  , neverRef "Data.Map.Internal" "member"
  , neverRef "Data.Map.Internal" "insert"
  , neverRef "Data.Map.Internal" "insertWith"
  , neverRef "Data.Map.Internal" "delete"
  , neverRef "Data.Map.Internal" "alter"
  , neverRef "Data.Map.Internal" "union"
  , neverRef "Data.Map.Internal" "unionWith"
  , neverRef "Data.Map.Internal" "intersection"
  , neverRef "Data.Map.Internal" "difference"
  , neverRef "Data.Map.Internal" "filterWithKey"
  , neverRef "Data.Map.Internal" "fromFoldableWith"
  , neverRef "Data.Array" "mapMaybe"
  , neverRef "Data.Array" "sortBy"
  , neverRef "Data.List" "sort"
  , neverRef "Data.List" "sortBy"
  , neverRef "Data.List" "group"
  , neverRef "Data.List" "groupBy"
  , neverRef "Data.List" "groupAll"
  , neverRef "Data.List" "groupAllBy"
  , neverRef "Data.Foldable" "find"
  , neverRef "Data.Foldable" "findMap"
  , neverRef "Data.Argonaut.Decode.Class" "decodeRecord"
  , neverRef "Data.Argonaut.Decode.Class" "decodeArray"
  , neverRef "Data.Argonaut.Decode.Class" "decodeJsonInt"
  , neverRef "Data.Argonaut.Decode.Class" "decodeJsonNumber"
  , neverRef "Data.Argonaut.Decode.Class" "decodeJsonString"
  , neverRef "Data.Argonaut.Decode.Class" "decodeJsonBoolean"
  , neverRef "Data.Argonaut.Decode.Class" "decodeJsonJson"
  , neverRef "Data.Argonaut.Decode.Class" "decodeJsonMaybe"
  , neverRef "Data.Argonaut.Decode.Class" "gDecodeJsonCons"
  , neverRef "Data.Argonaut.Decode.Class" "gDecodeJsonNil"
  , neverRef "Data.Argonaut.Decode.Class" "decodeFieldId"
  , neverRef "Data.Argonaut.Decode.Class" "decodeFieldMaybe"
  ]
  where
  neverRef modName ident =
    Tuple (EvalExtern (Qualified (Just (ModuleName modName)) (Ident ident))) (Map.singleton InlineRef InlineNever)

buildSourceMetadata :: Array (Module Ann) -> List.List (Module Ann) -> { metadata :: CodegenMetadata, globalTypesMap :: Map.Map String ExprType }
buildSourceMetadata sourceModules modulesWithClasses =
  let
    elidedCtors = collectElidedConstructors sourceModules
    ctorTypes = buildConstructorTypes sourceModules
    globalTypesMap = buildGlobalTypes sourceModules
    globalTypes = LookupTable.fromMap globalTypesMap
    classDeclsFields = buildClassFields sourceModules
    reboxFields = buildReboxFieldIndex ctorTypes classDeclsFields
    pointerMetadata = buildPointerAdtMetadata (List.toUnfoldable modulesWithClasses)
    { enumAdts, enumCtors } = buildEnumAdtMetadata sourceModules
    flatSumAdts = buildFlatSumAdtMetadata sourceModules
    declarations = buildRecordShapeDeclarations pointerMetadata.pointerAdtPaths enumAdts sourceModules
    usage = collectSharedUsageChunk declarations sourceModules
    sharedPairs = Set.toUnfoldable usage.pairs
    pointerAdtPaths = Map.update (\info -> Just (info { sharedPairs = sharedPairs }))
      "Data.Tuple.Tuple" pointerMetadata.pointerAdtPaths
    sharedRecords = Set.difference usage.selected usage.nativeLoops
  in
    { globalTypesMap
    , metadata:
        { elidedCtors
        , ctorTypes
        , globalTypes
        , globalFunctions: Map.empty
        , ffiFunctions: Map.empty
        , classDeclsFields
        , reboxFields
        , pointerAdtPaths
        , pointerAdtNodes: pointerMetadata.pointerAdtNodes
        , pointerAdtLeaves: pointerMetadata.pointerAdtLeaves
        , enumAdts
        , enumCtors
        , flatSumAdts
        , sharedRecords
        }
    }

failResult :: String -> CompileResult
failResult err =
  { ok: false
  , error: err
  , filename: "main.go"
  , code: ""
  , runnableBundle: ""
  }

compileGo :: Array CoreFnEntry -> Array ForeignEntry -> String -> Effect CompileResult
compileGo corefnEntries _foreignEntries mainModule =
  case traverse decodeOne corefnEntries of
    Left err -> pure (failResult err)
    Right decoded -> do
      let
        sortedModules = sortModules (List.fromFoldable decoded)
        sourceModules = List.toUnfoldable sortedModules :: Array (Module Ann)
        modulesWithClasses = map addClassDataDeclarations sortedModules
        { metadata: baseMetadata, globalTypesMap } = buildSourceMetadata sourceModules modulesWithClasses
        monoModules = monomorphizeModules globalTypesMap modulesWithClasses
        parsedDirectives = parseDirectiveFile defaultDirectives
        directives = Map.unionWith Map.union gopursDirectives parsedDirectives.directives

      globalFnsRef <- Ref.new Map.empty
      mainCodeRef <- Ref.new (Nothing :: Maybe String)

      buildModules
        { directives
        , rewriteLimit: 10000
        , analyzeCustom: \_ _ -> Nothing
        , foreignSemantics: coreForeignSemantics
        , traceIdents: Set.empty
        , onPrepareModule: \_ mod -> pure mod
        , onSkipModule: \_ _ -> pure Nothing
        , onCodegenModule: \_ _ backendMod _ -> do
            curGlobalFns <- Ref.read globalFnsRef
            let
              meta = baseMetadata { globalFunctions = curGlobalFns }
              res = CodeGen.translateWithFunctions meta backendMod
            Ref.modify_ (Map.union res.functions) globalFnsRef
            when (unwrap backendMod.name == mainModule) do
              Ref.write (Just res.code) mainCodeRef
        }
        monoModules

      mbCode <- Ref.read mainCodeRef
      case mbCode of
        Just code -> pure { ok: true, error: "", filename: "main.go", code, runnableBundle: "" }
        Nothing -> pure (failResult ("Main module not found: " <> mainModule))
  where
  decodeOne entry = case parseModule entry.json of
    Left err -> Left ("Failed to decode CoreFn for " <> entry.modName <> ": " <> err)
    Right mod -> Right mod

main :: Effect Unit
main = registerGoBackend compileGo
