module WgslBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (class Foldable, foldl)
import Data.List (List)
import Data.List as List
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..))
import Data.Newtype (unwrap)
import Data.Set (Set)
import Data.Set as Set
import Data.String as String
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Data.Tuple (Tuple(..))
import Effect (Effect)
import Effect.Ref as Ref
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann(..), Bind(..), Binding(..), Expr(..), ExprType, Ident(..), Meta(..), Module(..), ModuleName(..), Qualified(..), importName)
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics (InlineDirectiveMap)
import Purwgsl.Builtins (builtinInlineDirectives, wgslForeignSemantics)
import Purwgsl.CodeGen (compileToWgsl)
import Purwgsl.Monomorphize (monomorphizeModules)
import Purwgsl.Types (NewtypeInfo)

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

foreign import registerWgslBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect BackendResult)
  -> Effect Unit

wgslDirectives :: InlineDirectiveMap
wgslDirectives =
  let
    baseDirectives = (parseDirectiveFile defaultDirectives).directives
  in
    Map.union builtinInlineDirectives baseDirectives

failResult :: String -> BackendResult
failResult err =
  { ok: false
  , error: err
  , filename: ""
  , code: ""
  , runnableBundle: ""
  }

decodeCoreFnEntry :: CoreFnEntry -> Either String (Module Ann)
decodeCoreFnEntry entry = case parseModule entry.json of
  Left err -> Left ("Failed to decode CoreFn for " <> entry.modName <> ": " <> err)
  Right mod -> Right mod

selectReachableModules :: ModuleName -> List (Module Ann) -> Either String (List (Module Ann))
selectReachableModules target modules =
  let
    modMap :: Map ModuleName (Module Ann)
    modMap = foldl (\acc m@(Module rec) -> Map.insert rec.name m acc) Map.empty modules
  in
    if not (Map.member target modMap) then
      Left ("Module not found: " <> unwrap target)
    else
      let
        reachable = collectDeps modMap Set.empty [ target ]
      in
        Right (List.filter (\(Module rec) -> Set.member rec.name reachable) modules)

collectDeps :: Map ModuleName (Module Ann) -> Set ModuleName -> Array ModuleName -> Set ModuleName
collectDeps modMap visited queue = case Array.uncons queue of
  Nothing -> visited
  Just { head: current, tail: rest } ->
    if Set.member current visited then
      collectDeps modMap visited rest
    else
      let
        visited' = Set.insert current visited
        next = case Map.lookup current modMap of
          Nothing -> []
          Just (Module rec) -> map importName rec.imports
      in
        collectDeps modMap visited' (rest <> next)

collectRawCoreFnTypes :: forall f. Foldable f => f (Module Ann) -> Map (Qualified Ident) ExprType
collectRawCoreFnTypes = foldl addMod Map.empty
  where
  addMod acc (Module m) = foldl (addBind m.name) acc m.decls
  addBind modName acc = case _ of
    NonRec (Binding (Ann ann) ident _) -> case ann.type of
      Just ty -> Map.insert (Qualified (Just modName) ident) ty acc
      Nothing -> acc
    Rec bs ->
      foldl
        (\a (Binding (Ann ann) ident _) -> case ann.type of
          Just ty -> Map.insert (Qualified (Just modName) ident) ty a
          Nothing -> a
        )
        acc
        bs

collectNewtypeInfo :: forall f. Foldable f => f (Module Ann) -> NewtypeInfo
collectNewtypeInfo = foldl addMod { newtypeTypes: Set.empty, newtypeCtors: Set.empty }
  where
  exprMeta = case _ of
    ExprAbs (Ann a) _ _ -> a.meta
    ExprConstructor (Ann a) _ _ _ -> a.meta
    ExprVar (Ann a) _ -> a.meta
    _ -> Nothing
  isNtBind (Ann a) e = a.meta == Just IsNewtype || exprMeta e == Just IsNewtype
  addMod acc (Module m) =
    let
      modStr = unwrap m.name
      ctorsInMod = foldl
        (\s bind -> case bind of
          NonRec (Binding ann (Ident n) e) | isNtBind ann e -> Set.insert (modStr <> "." <> n) s
          _ -> s
        )
        Set.empty
        m.decls
      typesInMod = foldl
        (\s decl -> case decl.constructors of
          [ single ] | Array.length single.fields == 1 && Set.member (modStr <> "." <> single.name) ctorsInMod ->
            Set.insert (modStr <> "." <> decl.name) s
          _ -> s
        )
        Set.empty
        m.dataDecls
    in
      { newtypeTypes: Set.union typesInMod acc.newtypeTypes
      , newtypeCtors: Set.union ctorsInMod acc.newtypeCtors
      }

type StageChoice =
  { kernel :: Maybe String
  , vertex :: Maybe String
  , fragment :: Maybe String
  }

detectStage :: CompileOpts -> Set String -> StageChoice
detectStage opts exportedBindings =
  case opts.wgslStage of
    "fragment" ->
      let
        entry = if opts.wgslEntry /= "" then opts.wgslEntry else "shadePixel"
      in
        { kernel: Nothing, vertex: Nothing, fragment: Just entry }
    "compute" ->
      let
        entry =
          if opts.wgslEntry /= "" then opts.wgslEntry
          else if Set.member "stepParticle" exportedBindings then "stepParticle"
          else "stepItem"
      in
        { kernel: Just entry, vertex: Nothing, fragment: Nothing }
    "graphics" ->
      case map String.trim (String.split (Pattern ",") opts.wgslEntry) of
        [ vs, fs ] | vs /= "" && fs /= "" ->
          { kernel: Nothing, vertex: Just vs, fragment: Just fs }
        _ ->
          { kernel: Nothing, vertex: Just "shadeVertex", fragment: Just "shadeFragment" }
    "library" ->
      { kernel: Nothing, vertex: Nothing, fragment: Nothing }
    _ ->
      if Set.member "shadePixel" exportedBindings then
        { kernel: Nothing, vertex: Nothing, fragment: Just "shadePixel" }
      else if Set.member "stepParticle" exportedBindings then
        { kernel: Just "stepParticle", vertex: Nothing, fragment: Nothing }
      else if Set.member "stepItem" exportedBindings then
        { kernel: Just "stepItem", vertex: Nothing, fragment: Nothing }
      else
        { kernel: Nothing, vertex: Nothing, fragment: Nothing }

compileWgsl
  :: Array CoreFnEntry
  -> Array ForeignEntry
  -> String
  -> CompileOpts
  -> Effect BackendResult
compileWgsl corefnEntries _foreignEntries mainModule opts = do
  let targetMod = ModuleName mainModule
  case traverse decodeCoreFnEntry corefnEntries of
    Left err -> pure (failResult err)
    Right decodedMods -> do
      let sortedMods = sortModules (List.fromFoldable decodedMods)
      case selectReachableModules targetMod sortedMods of
        Left err -> pure (failResult err)
        Right reachableMods -> do
          let
            exportedNames :: Set String
            exportedNames = case List.find (\(Module m) -> m.name == targetMod) reachableMods of
              Nothing -> Set.empty
              Just (Module m) -> Set.fromFoldable (map (\(Ident n) -> n) m.exports)

            monoMods = monomorphizeModules reachableMods
            rawTypes = collectRawCoreFnTypes monoMods
            newtypes = collectNewtypeInfo monoMods

          backendModsRef <- Ref.new ([] :: Array BackendModule)

          buildModules
            { directives: wgslDirectives
            , rewriteLimit: 100
            , analyzeCustom: \_ _ -> Nothing
            , foreignSemantics: wgslForeignSemantics
            , traceIdents: Set.empty
            , onPrepareModule: \_ m -> pure m
            , onSkipModule: \_ _ -> pure Nothing
            , onCodegenModule: \_ _ backendMod _ ->
                Ref.modify_ (\arr -> Array.snoc arr backendMod) backendModsRef
            }
            monoMods

          backendMods <- Ref.read backendModsRef

          let
            mainBindings :: Set String
            mainBindings = case Array.find (\m -> m.name == targetMod) backendMods of
              Nothing -> Set.empty
              Just bm -> Set.fromFoldable
                (Array.concatMap (\g -> map (\(Tuple (Ident n) _) -> n) g.bindings) bm.bindings)

            visibleBindings =
              if Set.isEmpty exportedNames then mainBindings
              else Set.intersection exportedNames mainBindings

            stage = detectStage opts visibleBindings
            paramsName = if opts.wgslParams == "" then "Params" else opts.wgslParams
            itemName = if opts.wgslItem == "" then "Item" else opts.wgslItem
            cfg =
              { mainModule: targetMod
              , kernel: stage.kernel
              , kernels: []
              , workgroupKernel: Nothing
              , workgroupRounds: Nothing
              , vertex: stage.vertex
              , fragment: stage.fragment
              , fragments: []
              , workgroupSize: { x: 64, y: 1, z: 1 }
              , explicitWorkgroupSize: false
              , enableF16: false
              , paramsName
              , itemName
              , vertexName: "Vertex"
              , varyingsName: "Varyings"
              , instanceName: "Instance"
              }

          case compileToWgsl cfg rawTypes newtypes backendMods of
            Left err -> pure (failResult ("WGSL codegen error: " <> err))
            Right res ->
              pure
                { ok: true
                , error: ""
                , filename: "shader.wgsl"
                , code: res.wgsl
                , runnableBundle: res.layoutJs
                }

main :: Effect Unit
main = registerWgslBackend compileWgsl
