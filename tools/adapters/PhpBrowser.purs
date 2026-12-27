module PhpBrowser (main) where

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
import Data.String as String
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Ref as Ref
import Phpurs.CodeGen (translate)
import Phpurs.Foreign (genForeignModule)
import Phpurs.PhpAst (PhpFile)
import Phpurs.Printer (printPhpFile)
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.Convert (BackendModule)
import PureScript.Backend.Optimizer.CoreFn (Ann, Module(..), importName)
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
import PureScript.Backend.Optimizer.Directives.Defaults (defaultDirectives)
import PureScript.Backend.Optimizer.Semantics.Foreign (coreForeignSemantics)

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

foreign import registerPhpBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult)
  -> Effect Unit

type BuiltMod =
  { coreFnMod :: Module Ann
  , backendMod :: BackendModule
  }

type FoldAcc =
  { allArities :: Map String Int
  , target :: Maybe { phpFile :: PhpFile, foreignCode :: String }
  }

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
      let
        filename = mainModule <> ".php"
      in
        case decodeEntries corefnEntries of
          Left err ->
            pure
              { ok: false
              , error: err
              , filename
              , code: ""
              , runnableBundle: ""
              }
          Right decodedMods -> do
            let sorted = sortModules decodedMods
            modsRef <- Ref.new (Nil :: List BuiltMod)
            let
              buildOpts =
                { analyzeCustom: \_ _ -> Nothing
                , directives
                , foreignSemantics: coreForeignSemantics
                , onPrepareModule: \_ m -> pure m
                , onSkipModule: \_ _ -> pure Nothing
                , onCodegenModule: \_ coreFnMod backendMod _ ->
                    Ref.modify_ (\acc -> Cons { coreFnMod, backendMod } acc) modsRef
                , traceIdents: Set.empty
                , rewriteLimit: 10000
                }
            buildModules buildOpts sorted
            builtMods <- Array.reverse <<< Array.fromFoldable <$> Ref.read modsRef
            let
              initAcc :: FoldAcc
              initAcc =
                { allArities: Map.empty
                , target: Nothing
                }

              step :: FoldAcc -> BuiltMod -> FoldAcc
              step acc { coreFnMod: Module coreFnMod, backendMod } =
                let
                  importsArray = map
                    (\i -> String.split (Pattern ".") (unwrap (importName i)))
                    coreFnMod.imports
                  phpFile = translate importsArray backendMod
                  fm = genForeignModule
                    { moduleName: backendMod.name
                    , bindings: backendMod.foreign
                    , source: ""
                    }
                  arities = Map.union fm.arities phpFile.arities
                  allArities = Map.union arities acc.allArities
                  target =
                    if unwrap backendMod.name == mainModule then
                      Just { phpFile, foreignCode: fm.code }
                    else
                      acc.target
                in
                  { allArities, target }

              folded = foldl step initAcc builtMods
            case folded.target of
              Nothing ->
                pure
                  { ok: false
                  , error: "Target module not found: " <> mainModule
                  , filename
                  , code: ""
                  , runnableBundle: ""
                  }
              Just t ->
                pure
                  { ok: true
                  , error: ""
                  , filename
                  , code: printPhpFile false t.foreignCode folded.allArities t.phpFile
                  , runnableBundle: ""
                  }

  registerPhpBackend compile
