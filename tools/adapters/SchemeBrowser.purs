module SchemeBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.List (List(..))
import Data.List as List
import Data.Map as Map
import Data.Maybe (Maybe(..), maybe)
import Data.Set as Set
import Data.Traversable (traverse)
import Data.Tuple (Tuple(..))
import Dodo as Dodo
import Effect (Effect)
import Effect.Ref as Ref
import PureScript.Backend.Chez.Convert (codegenModule)
import PureScript.Backend.Chez.Directives (chezDefaultDirectives)
import PureScript.Backend.Chez.Printer as ChezPrinter
import PureScript.Backend.Chez.Syntax (ChezLibrary)
import PureScript.Backend.Optimizer.Builder (buildModules)
import PureScript.Backend.Optimizer.CoreFn (Ann, Bind(..), Binding(..), DataConstructor, DataDecl, Expr(..), ExprType(..), Ident(..), Module(..), ModuleName(..), ProperName(..), Qualified(..), importName)
import PureScript.Backend.Optimizer.CoreFn.Json.Text (parseModule)
import PureScript.Backend.Optimizer.CoreFn.Sort (sortModules)
import PureScript.Backend.Optimizer.Directives (parseDirectiveFile)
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

foreign import registerSchemeBackend
  :: (Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult)
  -> Effect Unit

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

main :: Effect Unit
main = do
  let
    { directives } = parseDirectiveFile chezDefaultDirectives
    foreignSemantics = Map.filterKeys
      (\(Qualified m _) -> m /= Just (ModuleName "Effect.Ref"))
      coreForeignSemantics

    compile :: Array CoreFnEntry -> Array ForeignEntry -> String -> CompileOpts -> Effect CompileResult
    compile corefnEntries _foreignEntries mainModule _opts = do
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
            let sortedMods = sortModules (List.fromFoldable reachableMods)
            resultLibRef <- Ref.new (Nothing :: Maybe ChezLibrary)

            let
              onCodegenModule _ (Module { name: modName }) backend _ =
                when (modName == targetModName) do
                  Ref.write (Just (codegenModule backend)) resultLibRef

              buildOpts =
                { analyzeCustom: \_ _ -> Nothing
                , directives
                , foreignSemantics
                , onPrepareModule: \_ m -> pure m
                , onSkipModule: \_ _ -> pure Nothing
                , onCodegenModule
                , traceIdents: Set.empty
                , rewriteLimit: 10_000
                }

            buildModules buildOpts sortedMods
            mbLib <- Ref.read resultLibRef
            case mbLib of
              Nothing ->
                pure (failResult ("Main module was not emitted: " <> mainModule))
              Just chezLib ->
                pure
                  { ok: true
                  , error: ""
                  , filename: mainModule <> ".ss"
                  , code: Dodo.print Dodo.plainText Dodo.twoSpaces (ChezPrinter.printLibrary chezLib)
                  , runnableBundle: ""
                  }

  registerSchemeBackend compile
