module JavaBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List (List(..))
import Data.List as List
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..), fromMaybe)
import Data.Newtype (unwrap)
import Data.Set (Set)
import Data.Set as Set
import Data.Traversable (traverse)
import Data.Tuple (Tuple(..))
import Effect (Effect)
import Effect.Ref as Ref
import Javapurs.Config (PipelineOptions)
import Javapurs.DirectCalls (collectDirectExports)
import Javapurs.Naming (adtInterfaceName, modulePrefix, sanitizeName)
import Javapurs.Pipeline (lowerModuleWithTypes)
import Javapurs.Printer (printDeclsWithProvidedFfi)
import Javapurs.RecordTypes (CtorFieldMap, GlobalTypeMap)
import Javapurs.Runtime (packageHeader)
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann, Ident(..), Module(..), ModuleName(..), Qualified(..))
import PureScript.Backend.Optimizer.CoreFn as CoreFn
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics (EvalRef(..), InlineDirectiveMap, NeutralExpr(..))
import PureScript.Backend.Optimizer.Semantics.Foreign (coreForeignSemantics)
import PureScript.Backend.Optimizer.Syntax (BackendSyntax(..))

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

foreign import registerJavaBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult)
  -> Effect Unit

qRef :: String -> String -> EvalRef
qRef mn id_ = EvalExtern (Qualified (Just (ModuleName mn)) (Ident id_))

directivesToClear :: Array EvalRef
directivesToClear =
  [ qRef "Data.Eq" "eqArray"
  , qRef "Data.Foldable" "foldM"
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

javapursOverrideDirectives :: String
javapursOverrideDirectives =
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

  Control.Monad.Rec.Class.tailRecM arity=1
  Control.Monad.ST.Internal.monadRecST.tailRecM never
  Control.Monad.Rec.Class.monadRecEffect.tailRecM never

  Data.Map.Internal.lookup arity=1
  Data.Map.Internal.member arity=1
  Data.Map.Internal.unionWith arity=1
  Data.Map.Internal.union arity=1
  Data.Map.Internal.intersectionWith arity=1
  Data.Map.Internal.intersection arity=1
  Data.Map.Internal.difference arity=1
  Data.Map.Internal.fromFoldable arity=2
  Data.Map.Internal.fromFoldableWith arity=2
  Data.Set.member arity=1
  Data.Set.union arity=1
  Data.Set.intersection arity=1
  Data.Set.difference arity=1
  Data.Set.fromFoldable arity=2

  Data.Array.index arity=2
  Data.String.CodeUnits.charAt arity=2

  Foreign.Object.traversableObject never
  Foreign.Object.traversableWithIndexObject never

  Data.Either.bindEither.bind arity=2
  Data.Either.functorEither.map arity=1
  Data.Bifunctor.lmap arity=2
  Data.Traversable.sequence arity=2
  Data.TraversableWithIndex.traverseWithIndex arity=2
  """

javapursDirectives :: InlineDirectiveMap
javapursDirectives =
  let
    base = (parseDirectiveFile defaultDirectives).directives
    cleaned = foldl (flip Map.delete) base directivesToClear
    overrides = (parseDirectiveFile javapursOverrideDirectives).directives
  in
    Map.union overrides cleaned

defaultPipelineOptions :: PipelineOptions
defaultPipelineOptions =
  { codegen:
      { typedRecords: true
      , loopInvariants: true
      , directCalls: true
      , intFunctions: true
      , ownership: true
      }
  , chunkEnabled: true
  }

seedPureForeigns :: Set String
seedPureForeigns = Set.fromFoldable
  [ "Data.Unit.unit"
  , "Data.Traversable.traverseArrayImpl"
  , "Data.Foldable.foldrArray"
  , "Data.Foldable.foldlArray"
  , "Data.Functor.arrayMap"
  , "Data.Eq.eqIntImpl", "Data.Eq.eqNumberImpl", "Data.Eq.eqStringImpl", "Data.Eq.eqCharImpl", "Data.Eq.eqBooleanImpl", "Data.Eq.eqArrayImpl"
  , "Data.Ord.ordIntImpl", "Data.Ord.ordNumberImpl", "Data.Ord.ordStringImpl", "Data.Ord.ordCharImpl", "Data.Ord.ordBooleanImpl", "Data.Ord.ordArrayImpl"
  , "Data.Semiring.intAdd", "Data.Semiring.intMul", "Data.Semiring.numAdd", "Data.Semiring.numMul"
  , "Data.Ring.intSub", "Data.Ring.numSub"
  , "Data.Semigroup.concatString", "Data.Semigroup.concatArray"
  , "Data.HeytingAlgebra.boolConj", "Data.HeytingAlgebra.boolDisj", "Data.HeytingAlgebra.boolNot"
  , "Data.Array.length", "Data.Array.indexImpl", "Data.Array.unsafeIndexImpl", "Data.Array.sliceImpl", "Data.Array.rangeImpl", "Data.Array.replicateImpl"
  , "Data.String.CodeUnits.length", "Data.String.CodeUnits._charAt", "Data.String.CodeUnits.slice", "Data.String.CodeUnits.take", "Data.String.CodeUnits.drop", "Data.String.CodeUnits.singleton"
  ]

collectKnownAdts :: Array (Tuple (Module Ann) BackendModule) -> Map String String
collectKnownAdts = foldl addMod Map.empty
  where
  addMod acc (Tuple _ bm) =
    let modClass = modulePrefix bm.name
    in foldl
      (\m decl ->
        if Array.null decl.constructors then m
        else Map.insert (unwrap bm.name <> "." <> decl.name) (adtInterfaceName modClass decl.name) m)
      acc
      bm.dataDecls

collectKnownCtorFields :: Array (Tuple (Module Ann) BackendModule) -> CtorFieldMap
collectKnownCtorFields = foldl addMod Map.empty
  where
  addMod acc (Tuple _ bm) =
    let modName = unwrap bm.name
    in foldl
      (\m decl -> foldl
        (\m' ctor -> Map.insert (modName <> "." <> decl.name <> "#" <> ctor.name)
          { typeParams: decl.vars, fields: ctor.fields } m')
        m decl.constructors)
      acc
      bm.dataDecls

collectGlobalTypes :: Array (Tuple (Module Ann) BackendModule) -> GlobalTypeMap
collectGlobalTypes = foldl addMod Map.empty
  where
  addMod acc (Tuple _ bm) =
    let
      modName = unwrap bm.name
      fromBindings = foldl
        (\m grp -> foldl
          (\m' (Tuple (Ident nm) (NeutralExpr syn)) -> case syn of
            Typed ty _ -> Map.insert (modName <> "." <> nm) ty m'
            _ -> m')
          m grp.bindings)
        acc
        bm.bindings
    in
      foldl
        (\m (Tuple (Ident nm) mbTy) -> case mbTy of
          Just ty -> Map.insert (modName <> "." <> nm) ty m
          Nothing -> m)
        fromBindings
        (Map.toUnfoldable bm.foreign :: Array _)

collectPureGlobals :: Array (Tuple (Module Ann) BackendModule) -> Set String
collectPureGlobals = foldl (\acc (Tuple _ bm) -> Set.union acc (collectMod acc bm)) seedPureForeigns
  where
  collectMod known0 bm =
    let
      modName = unwrap bm.name
      after = foldl (\s grp ->
        let
          grpNames = Set.fromFoldable (map (\(Tuple (Ident nm) _) -> modName <> "." <> nm) grp.bindings)
          scope = if grp.recursive then Set.union grpNames s else s
        in
          if grp.recursive then
            if Array.all (\(Tuple _ expr) -> isPureExpr modName scope expr) grp.bindings then scope
            else s
          else
            foldl (\s' (Tuple (Ident nm) expr) ->
              if isPureExpr modName s' expr then Set.insert (modName <> "." <> nm) s' else s')
              s grp.bindings
      ) known0 bm.bindings
    in
      Set.difference after known0

  isEffectTy = case _ of
    CoreFn.ADT name _ _ -> name == "Effect.Effect" || name == "Control.Monad.ST.Internal.ST"
    CoreFn.TypeApp head _ -> isEffectTy head
    _ -> false

  isPureExpr modName known (NeutralExpr syn) = case syn of
    EffectDefer _ -> false
    EffectPure _ -> false
    EffectBind _ _ _ _ -> false
    UncurriedEffectAbs _ _ -> false
    UncurriedEffectApp _ _ -> false
    PrimEffect _ -> false
    Typed ty _ | isEffectTy ty -> false
    Var (Qualified mbMod (Ident nm)) ->
      let targetMod = fromMaybe modName (map unwrap mbMod)
      in Set.member (targetMod <> "." <> nm) known
    _ -> Array.all (isPureExpr modName known) (Array.fromFoldable syn)

decodeEntries :: Array CoreFnEntry -> Either String (Array (Module Ann))
decodeEntries = traverse decodeOne
  where
  decodeOne entry = case parseModule entry.json of
    Left err -> Left ("CoreFn decode error in " <> entry.modName <> ": " <> err)
    Right mod -> Right mod

compileJava :: Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult
compileJava corefnEntries _foreignEntries mainModule _opts =
  let
    filename = mainModule <> ".java"
  in
    case decodeEntries corefnEntries of
      Left err ->
        pure { ok: false, error: err, filename, code: "", runnableBundle: "" }
      Right decodedMods -> do
        let sorted = sortModules (List.fromFoldable decodedMods)
        pairsRef <- Ref.new (Nil :: List (Tuple (Module Ann) BackendModule))
        buildModules
          { directives: javapursDirectives
          , rewriteLimit: 10000
          , analyzeCustom: \_ _ -> Nothing
          , foreignSemantics: coreForeignSemantics
          , traceIdents: Set.empty
          , onPrepareModule: \_ m -> pure m
          , onSkipModule: \_ _ -> pure Nothing
          , onCodegenModule: \_ coreFnMod backendMod _ ->
              Ref.modify_ (Cons (Tuple coreFnMod backendMod)) pairsRef
          }
          sorted
        pairs <- Array.reverse <<< Array.fromFoldable <$> Ref.read pairsRef
        case Array.find (\(Tuple _ bm) -> unwrap bm.name == mainModule) pairs of
          Nothing ->
            pure { ok: false, error: "Target module not found: " <> mainModule, filename, code: "", runnableBundle: "" }
          Just (Tuple (Module source) optimized) ->
            let
              knownAdts = collectKnownAdts pairs
              knownCtorFields = collectKnownCtorFields pairs
              globalTypes = collectGlobalTypes pairs
              pureGlobals = collectPureGlobals pairs
              crossExports = collectDirectExports knownAdts pairs
              exportedNames = Set.fromFoldable (map (\(Ident nm) -> sanitizeName nm) source.exports)
              javaFile = lowerModuleWithTypes
                knownAdts
                knownCtorFields
                globalTypes
                pureGlobals
                crossExports
                exportedNames
                Map.empty
                defaultPipelineOptions
                optimized
              className = modulePrefix source.name
              classSource =
                packageHeader "purs"
                  <> "@SuppressWarnings({\"unchecked\", \"cast\"})\n"
                  <> "public class " <> className <> " {\n"
                  <> printDeclsWithProvidedFfi Set.empty javaFile.decls
                  <> "\n}\n"
            in
              pure
                { ok: true
                , error: ""
                , filename: className <> ".java"
                , code: classSource
                , runnableBundle: ""
                }

main :: Effect Unit
main = registerJavaBackend compileJava
