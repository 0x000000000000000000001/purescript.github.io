module PythonBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List (List(..))
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..))
import Data.Newtype (unwrap)
import Data.Set as Set
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Ref as Ref
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann, Ident, Module, Qualified)
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import Pypurs.CodeGen.Convert
  ( CtorMetaMap
  , FnArityMap
  , codegenModule
  , defaultCodegenOptions
  , extractModuleCtors
  )
import Pypurs.CodeGen.Convert.Env (FnConv(..))
import Pypurs.CodeGen.Foreign (pyForeignSemantics)
import Pypurs.Printer (printModularModule)
import Pypurs.PyAst (PyModule)
import Pypurs.PyPass.Pipeline as PyPass
import Pypurs.TastPass.Pipeline as TastPass
import Pypurs.TastPass.StaticSpec.Support (StaticDicts)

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

foreign import registerPythonBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult)
  -> Effect Unit

type FoldAcc =
  { ctors :: CtorMetaMap
  , arities :: FnArityMap
  , dicts :: StaticDicts
  , targetPy :: Maybe PyModule
  }

extractPureArities :: FnArityMap -> Map (Qualified Ident) Int
extractPureArities =
  Map.mapMaybe case _ of
    FnPureUncurried n -> Just n
    FnEffectDirect _ -> Nothing

decodeEntries :: Array CoreFnEntry -> Either String (Array (Module Ann))
decodeEntries = traverse decodeOne
  where
  decodeOne entry = case parseModule entry.json of
    Left err -> Left ("CoreFn decode error in " <> entry.modName <> ": " <> err)
    Right mod -> Right mod

main :: Effect Unit
main = do
  let directives = (parseDirectiveFile defaultDirectives).directives

  let
    compile
      :: Array CoreFnEntry
      -> Array ForeignEntry
      -> String
      -> CompileOpts
      -> Effect CompileResult
    compile corefnEntries _foreignEntries mainModule _opts =
      case decodeEntries corefnEntries of
        Left err ->
          pure
            { ok: false
            , error: err
            , filename: "main.py"
            , code: ""
            , runnableBundle: ""
            }
        Right decodedMods -> do
          let sorted = sortModules decodedMods
          modsRef <- Ref.new (Nil :: List BackendModule)
          let
            buildOpts =
              { analyzeCustom: \_ _ -> Nothing
              , directives
              , foreignSemantics: pyForeignSemantics
              , onPrepareModule: \_ m -> pure m
              , onSkipModule: \_ _ -> pure Nothing
              , onCodegenModule: \_ _ backendMod _ ->
                  Ref.modify_ (\acc -> Cons backendMod acc) modsRef
              , traceIdents: Set.empty
              , rewriteLimit: 10000
              }
          buildModules buildOpts sorted
          backendMods <- Array.reverse <<< Array.fromFoldable <$> Ref.read modsRef
          let
            initAcc :: FoldAcc
            initAcc =
              { ctors: Map.empty
              , arities: Map.empty
              , dicts: Map.empty
              , targetPy: Nothing
              }

            step :: FoldAcc -> BackendModule -> FoldAcc
            step acc backendMod =
              let
                pureArities = extractPureArities acc.arities
                tastRes = TastPass.optimizeModule Map.empty pureArities acc.dicts backendMod
                cgOpts = defaultCodegenOptions
                  { devMode = false
                  , privateNames = tastRes.privateNames
                  }
                cgRes = codegenModule cgOpts acc.ctors acc.arities Nothing tastRes.module_
                modCtors = extractModuleCtors tastRes.module_
                targetPy =
                  if unwrap backendMod.name == mainModule then
                    Just (PyPass.runPyPasses false cgRes.pyModule)
                  else
                    acc.targetPy
              in
                { ctors: Map.union modCtors acc.ctors
                , arities: Map.union cgRes.arities acc.arities
                , dicts: Map.union tastRes.exportedDicts acc.dicts
                , targetPy
                }

            folded = foldl step initAcc backendMods
          case folded.targetPy of
            Nothing ->
              pure
                { ok: false
                , error: "Target module not found: " <> mainModule
                , filename: "main.py"
                , code: ""
                , runnableBundle: ""
                }
            Just pyMod ->
              pure
                { ok: true
                , error: ""
                , filename: "main.py"
                , code: printModularModule pyMod false
                , runnableBundle: ""
                }

  registerPythonBackend compile
