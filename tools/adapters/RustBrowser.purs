module RustBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List as List
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..), fromMaybe)
import Data.Newtype (unwrap)
import Data.Set (Set)
import Data.Set as Set
import Data.String as String
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.Traversable (traverse)
import Data.Tuple (Tuple(..))
import Effect (Effect)
import Effect.Ref as Ref
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann, ExprType, Ident(..), Module(..), ModuleName(..), Qualified(..))
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics (EvalRef(..), InlineAccessor(..), InlineDirective(..), InlineDirectiveMap, insertDirective)
import PureScript.Backend.Optimizer.Semantics.Foreign (coreForeignSemantics)
import Purust.Analysis.ASTCollector as ASTCollector
import Purust.Analysis.ClassFields (superclassFields)
import Purust.Analysis.ModuleMetadata (buildGlobalArities, buildGlobalClassFields, buildGlobalUncurriedFns, chooseRecordShapes)
import Purust.Analysis.RecordLayouts (computeTypedRecordLayouts)
import Purust.CodeGen (codegenModuleWithFullCrossPruned, computeModuleRcPborrowFns, computeModuleStrBorrowFns, computeModuleUnboxedRetFns, fieldRenames, recordStructName)
import Purust.CodeGen.Array.AutoPar (computeForeignPureFns, computeModuleRoutingExports)
import Purust.CodeGen.Array.EmitConstTraverse (computeModulePhantomFunctors)
import Purust.CodeGen.Array.RoutingTypes (GpuExportMod, PureFnInfo)
import Purust.CodeGen.Loop.Analysis (computeModuleDirectEffFns)
import Purust.CodeGen.Types (DirectEffFnInfo, UnboxedRetKind)
import Purust.DataLayout (ValueEnums, opaqueEmptyTypesForModules, valueEnumsForModules)
import Purust.ModuleValues (eligibleValues)
import Purust.Opt.AdtMonomorph (monomorphizeAdts)
import Purust.Opt.DecoderSchemas (decoderSchemaDirectives)
import Purust.Opt.Monomorphization (buildGlobalTypes, monomorphizeLocalConstrained)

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

type CrossModState =
  { strBorrow :: Map String (Set Int)
  , rcPborrow :: Map String (Set Int)
  , unboxedRet :: Map String UnboxedRetKind
  , phantom :: Set String
  , directEffs :: Map String DirectEffFnInfo
  , pureFns :: Map String PureFnInfo
  , gpuMods :: Map String GpuExportMod
  , gpuExport :: Maybe GpuExportMod
  }

foreign import registerRustBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> Effect CompileResult)
  -> Effect Unit

emptyCrossModState :: CrossModState
emptyCrossModState =
  { strBorrow: Map.empty
  , rcPborrow: Map.empty
  , unboxedRet: Map.empty
  , phantom: Set.empty
  , directEffs: Map.empty
  , pureFns: Map.empty
  , gpuMods: Map.empty
  , gpuExport: Nothing
  }

insertMaybeGpuExport :: Maybe GpuExportMod -> Map String GpuExportMod -> Map String GpuExportMod
insertMaybeGpuExport mb m = case mb of
  Just g -> Map.insert (unwrap g.name) g m
  Nothing -> m

mergeCrossModState :: CrossModState -> CrossModState -> CrossModState
mergeCrossModState a b =
  { strBorrow: Map.union a.strBorrow b.strBorrow
  , rcPborrow: Map.union a.rcPborrow b.rcPborrow
  , unboxedRet: Map.union a.unboxedRet b.unboxedRet
  , phantom: Set.union a.phantom b.phantom
  , directEffs: Map.union a.directEffs b.directEffs
  , pureFns: Map.union a.pureFns b.pureFns
  , gpuMods: insertMaybeGpuExport a.gpuExport (Map.union a.gpuMods b.gpuMods)
  , gpuExport: Nothing
  }

buildStandardDirectives :: Map String ExprType -> InlineDirectiveMap
buildStandardDirectives globalArities =
  let
    parsed = parseDirectiveFile defaultDirectives
    preserveMonadRec current (Tuple mn nm) =
      let ref = EvalExtern (Qualified (Just (ModuleName mn)) (Ident nm))
      in case Map.lookup ref current >>= Map.lookup InlineRef of
        Just _ -> current
        Nothing -> insertDirective ref InlineRef InlineNever current
    preserveRefOnly current (Tuple mn nm) =
      let ref = EvalExtern (Qualified (Just (ModuleName mn)) (Ident nm))
          base = case Map.lookup ref current >>= Map.lookup InlineRef of
            Just _ -> current
            Nothing -> insertDirective ref InlineRef InlineNever current
      in insertDirective ref (InlineSpineProp "Apply0") InlineAlways
           (insertDirective ref (InlineProp "Apply0") InlineAlways
             (insertDirective ref (InlineProp "pure") InlineAlways base))
    tailRecDirectives0 = Array.foldl preserveRefOnly parsed.directives
      [ Tuple "Data.Maybe" "applicativeMaybe"
      , Tuple "Data.Either" "applicativeEither"
      , Tuple "Data.Identity" "applicativeIdentity"
      , Tuple "Effect" "applicativeEffect"
      ]
    tailRecDirectives = Array.foldl preserveMonadRec tailRecDirectives0
      [ Tuple "Control.Monad.Rec.Class" "monadRecEffect"
      , Tuple "Control.Monad.ST.Internal" "monadRecST"
      , Tuple "Control.Monad.Rec.Class" "monadRecEither"
      , Tuple "Control.Monad.Rec.Class" "monadRecMaybe"
      , Tuple "Effect.Ref" "modify_"
      , Tuple "Control.Monad.ST.Internal" "modify_"
      , Tuple "Data.Traversable" "traversableArray"
      , Tuple "Data.Traversable" "scanl"
      , Tuple "Data.TraversableWithIndex" "traversableWithIndexArray"
      , Tuple "Data.Foldable" "foldM"
      , Tuple "Data.Foldable" "foldMap"
      , Tuple "Data.FoldableWithIndex" "foldableWithIndexArray"
      , Tuple "Data.Enum" "enumFromTo"
      , Tuple "Data.Array" "mapMaybe"
      , Tuple "Data.Array" "fromFoldable"
      , Tuple "Data.Array" "unzip"
      , Tuple "Data.Array" "sort"
      , Tuple "Data.Array" "sortBy"
      , Tuple "Data.Array" "sortWith"
      , Tuple "Data.Array.ST" "sort"
      , Tuple "Data.Array.ST" "sortBy"
      , Tuple "Data.Array.ST" "sortWith"
      , Tuple "Data.Map.Internal" "lookup"
      , Tuple "Data.Map.Internal" "member"
      , Tuple "Data.Map.Internal" "insert"
      , Tuple "Data.Map.Internal" "insertWith"
      , Tuple "Data.Map.Internal" "delete"
      , Tuple "Data.Map.Internal" "alter"
      , Tuple "Data.Map.Internal" "union"
      , Tuple "Data.Map.Internal" "unionWith"
      , Tuple "Data.Map.Internal" "intersection"
      , Tuple "Data.Map.Internal" "intersectionWith"
      , Tuple "Data.Map.Internal" "difference"
      , Tuple "Data.Map.Internal" "filterWithKey"
      , Tuple "Data.Map.Internal" "fromFoldable"
      , Tuple "Data.Map.Internal" "fromFoldableWith"
      , Tuple "Data.Map.Internal" "toUnfoldable"
      , Tuple "Data.Map.Internal" "toUnfoldableUnordered"
      , Tuple "Data.Map.Internal" "eqMap"
      , Tuple "Data.Set" "fromFoldable"
      , Tuple "Data.List" "length"
      , Tuple "Data.List" "reverse"
      , Tuple "Data.List" "filter"
      , Tuple "Data.List" "sortBy"
      , Tuple "Data.List" "groupBy"
      , Tuple "Data.List" "zipWith"
      ]
  in
    decoderSchemaDirectives true globalArities tailRecDirectives

failResult :: String -> CompileResult
failResult err =
  { ok: false
  , error: err
  , filename: "main.rs"
  , code: ""
  , runnableBundle: ""
  }

compileRust :: Array CoreFnEntry -> Array ForeignEntry -> String -> Effect CompileResult
compileRust corefnEntries _foreignEntries mainModule =
  case traverse decodeOne corefnEntries of
    Left err -> pure (failResult err)
    Right decoded -> do
      let
        sortedModules = sortModules (List.fromFoldable decoded)
        monoModules = monomorphizeLocalConstrained (buildGlobalTypes (Array.fromFoldable sortedModules)) sortedModules
        finalModules = monomorphizeAdts (buildGlobalTypes (Array.fromFoldable monoModules)) monoModules
        finalModulesArr = List.toUnfoldable finalModules :: Array (Module Ann)

        shapeOccurrences = Array.concatMap ASTCollector.collectRecordShapesModule finalModulesArr
        classShapeOccurrences = Array.concatMap (\(Module mod) -> Array.concatMap (\classDecl ->
          let labels = map (\(Tuple n _) -> n) (Array.concat [ superclassFields classDecl, classDecl.methods ])
          in if Array.null labels then [] else [ { literal: false, shape: String.joinWith "," labels } ])
          mod.classDecls) finalModulesArr
        allShapes = chooseRecordShapes (shapeOccurrences <> classShapeOccurrences)
        shapeLabels = Set.fromFoldable (Array.filter (not <<< String.null)
          (Array.concatMap (\shape -> String.split (Pattern ",") shape) allShapes))
        classLabels = foldl (\acc (Module mod) -> foldl (\a classDecl ->
          Set.union a (Set.fromFoldable (map (\(Tuple n _) -> n)
            (Array.concat [ superclassFields classDecl, classDecl.methods ])))) acc mod.classDecls) Set.empty finalModules
        fieldRenameMap = fieldRenames (Set.union shapeLabels classLabels)
        knownRecordShapes = Set.fromFoldable $ map (\shape ->
          String.joinWith "," (Array.nub (Array.sortBy compare (Array.filter (not <<< String.null) (String.split (Pattern ",") shape))))
        ) allShapes
        classStructs = Set.fromFoldable (map (\occ -> recordStructName fieldRenameMap (String.split (Pattern ",") occ.shape)) classShapeOccurrences)
        renamedStructs = Set.fromFoldable $ Array.mapMaybe (\shape ->
          let labels = String.split (Pattern ",") shape
          in if Array.any (\l -> fromMaybe l (Map.lookup l fieldRenameMap) /= l) labels
             then Just (recordStructName fieldRenameMap labels)
             else Nothing
        ) (Array.fromFoldable knownRecordShapes)
        typedRecordLayouts = computeTypedRecordLayouts (recordStructName fieldRenameMap) (Set.union classStructs renamedStructs) "" finalModulesArr

        globalArities = buildGlobalArities finalModules
        globalClassFields = buildGlobalClassFields finalModules
        globalUncurriedFns = buildGlobalUncurriedFns finalModules
        globalValueEnums :: ValueEnums
        globalValueEnums = Set.unions
          [ valueEnumsForModules finalModules
          , opaqueEmptyTypesForModules finalModules
          ]
        directives = buildStandardDirectives globalArities

        computeCross :: CrossModState -> Module Ann -> BackendModule -> CrossModState
        computeCross cur coreFnMod backendMod =
          let
            modBor = computeModuleStrBorrowFns globalArities globalClassFields cur.strBorrow coreFnMod backendMod
            modRcPbor = computeModuleRcPborrowFns globalValueEnums globalArities cur.rcPborrow modBor coreFnMod backendMod
            modUnb = computeModuleUnboxedRetFns fieldRenameMap globalValueEnums globalArities globalClassFields modRcPbor cur.unboxedRet coreFnMod backendMod
            modPhan = computeModulePhantomFunctors backendMod
            modEff = computeModuleDirectEffFns globalValueEnums globalArities globalClassFields cur.directEffs coreFnMod backendMod
            modRout = computeModuleRoutingExports globalValueEnums globalArities cur.pureFns coreFnMod backendMod
          in
            { strBorrow: modBor
            , rcPborrow: modRcPbor
            , unboxedRet: modUnb
            , phantom: modPhan
            , directEffs: modEff
            , pureFns: modRout.pureFns
            , gpuMods: insertMaybeGpuExport modRout.gpuExport Map.empty
            , gpuExport: modRout.gpuExport
            }

      crossRef <- Ref.new emptyCrossModState
      mainCodeRef <- Ref.new (Nothing :: Maybe String)

      buildModules
        { directives
        , rewriteLimit: 10000
        , analyzeCustom: \_ _ -> Nothing
        , foreignSemantics: coreForeignSemantics
        , traceIdents: Set.empty
        , onPrepareModule: \_ mod -> pure mod
        , onSkipModule: \_ _ -> pure Nothing
        , onCodegenModule: \_ coreFnMod@(Module cm) backendMod _ -> do
            curCross <- Ref.read crossRef
            if unwrap cm.name == mainModule then do
              let
                dotted = unwrap backendMod.name
                modName = String.replaceAll (Pattern ".") (Replacement "_") dotted
                localForeignPure = computeForeignPureFns globalValueEnums modName globalArities (Array.fromFoldable (Map.keys cm.foreign))
                crossRouting =
                  { externalPureFns: Map.union localForeignPure curCross.pureFns
                  , externalGpuMods: curCross.gpuMods
                  , explainRouting: false
                  }
                rsBody = codegenModuleWithFullCrossPruned crossRouting false true false true curCross.phantom curCross.directEffs curCross.rcPborrow curCross.unboxedRet typedRecordLayouts
                  { threaded: false
                  , moduleValues: eligibleValues coreFnMod
                  , moduleExports: Set.fromFoldable cm.exports
                  , fieldRenames: fieldRenameMap
                  , knownRecordShapes
                  , jsonSchemas: true
                  , jsonLayouts: true
                  , jsonArrays: true
                  , uncurriedFns: globalUncurriedFns
                  , externalStrBorrowFns: curCross.strBorrow
                  }
                  globalValueEnums globalArities globalClassFields coreFnMod backendMod
                rawModules = Set.toUnfoldable (ASTCollector.collectModulesModule coreFnMod) :: Array String
                coreImports = Array.nub (Array.mapMaybe (\n ->
                  let nStr = String.replaceAll (Pattern ".") (Replacement "_") n
                  in if n == "Prim" || String.indexOf (Pattern "Prim.") n == Just 0 || nStr == modName then Nothing else Just nStr
                ) rawModules)
                importsRust = String.joinWith "\n" (map (\i -> "use Purs_" <> i <> "::*;") coreImports)
                header = "#![allow(warnings)]\nuse purust_core::*;\n" <> (if importsRust == "" then "" else importsRust <> "\n") <> "\n"
              Ref.write (Just (header <> rsBody)) mainCodeRef
            else do
              let modCross = computeCross curCross coreFnMod backendMod
              Ref.modify_ (mergeCrossModState modCross) crossRef
        }
        finalModules

      mbCode <- Ref.read mainCodeRef
      case mbCode of
        Just code -> pure { ok: true, error: "", filename: "main.rs", code, runnableBundle: "" }
        Nothing -> pure (failResult ("Main module not found: " <> mainModule))
  where
  decodeOne entry = case parseModule entry.json of
    Left err -> Left ("Failed to decode CoreFn for " <> entry.modName <> ": " <> err)
    Right mod -> Right mod

main :: Effect Unit
main = registerRustBackend compileRust
