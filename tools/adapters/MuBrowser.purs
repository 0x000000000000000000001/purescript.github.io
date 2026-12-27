module MuBrowser (main) where

import Prelude

import Data.Array as Array
import Data.Either (Either(..))
import Data.Foldable (foldl)
import Data.Map (Map)
import Data.Map as Map
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String as String
import Data.Tuple (Tuple(..))
import Effect (Effect)
import Effect.Ref as Ref
import Mu.Check (GlobalEnv, checkModuleWithCheckOpts, defaultCheckOptions, emptyGlobalEnv, extendGlobalEnv)
import Mu.CoreFn.ToJson (moduleToJsonWith)
import Mu.Diagnostic (Diagnostic, DiagnosticSeverity(..), diagnosticFromErrorString)
import Mu.Module.Externs (decodeInterfaceWith, decodeLocalInstsWith)
import Mu.Module.Interface (ModuleInterface)
import Mu.Pure (CodePointSource, DagPlan, MuPerfOps, PtrMemo(..), StrInterner(..))
import Mu.Syntax.Lexer (extractLeadingComments, tokenizeWith)
import Mu.Syntax.Parser (parseModule)
import Mu.Type.Types (Scheme, emptySubst, showConstraint, showTy)

foreign import data NativePtrMemo :: Type
foreign import data NativeStrInterner :: Type
foreign import data NativeCodePoints :: Type

foreign import newNativePtrMemo :: Int -> NativePtrMemo
foreign import nativePtrMemoApply :: forall a b. NativePtrMemo -> (a -> b) -> a -> b
foreign import newNativeStrInterner :: Int -> NativeStrInterner
foreign import nativeStrIntern :: NativeStrInterner -> String -> String
foreign import joinStrings :: String -> Array String -> String
foreign import joinInts :: String -> Array Int -> String
foreign import escapeJsonString :: String -> String
foreign import escapeLine :: String -> String
foreign import unescapeLine :: String -> String
foreign import splitLines :: String -> Array String
foreign import parseNumberImpl :: String -> { ok :: Boolean, value :: Number }
foreign import parseHexIntImpl :: String -> { ok :: Boolean, value :: Int }
foreign import charFromCode :: Int -> Char
foreign import newNativeCodePoints :: String -> NativeCodePoints
foreign import nativeCodePointsArray :: NativeCodePoints -> Array Int
foreign import nativeCodePointsSlice :: NativeCodePoints -> Int -> Int -> String
foreign import codePointsToString :: Array Int -> String
foreign import isUnicodeLower :: Int -> Boolean
foreign import isUnicodeUpper :: Int -> Boolean
foreign import isUnicodeOp :: Int -> Boolean
foreign import buildDagPlan :: Array String -> Array String -> DagPlan
foreign import computeAncestors :: Array Int -> Array Int -> Array Int -> Array Boolean

type BaseEntry =
  { modName :: String
  , iface :: String
  , insts :: String
  }

type InitResult =
  { ok :: Boolean
  , moduleCount :: Int
  , error :: String
  }

type JsDiag =
  { severity :: String
  , code :: String
  , message :: String
  , line :: Int
  , column :: Int
  , endLine :: Int
  , endColumn :: Int
  }

type JsBindingType =
  { name :: String
  , signature :: String
  }

type CompileResult =
  { ok :: Boolean
  , moduleName :: String
  , corefnJson :: String
  , diagnostics :: Array JsDiag
  , types :: Array JsBindingType
  , imports :: Array String
  }

foreign import registerMuApi
  :: (Array BaseEntry -> Effect InitResult)
  -> (String -> String -> Effect CompileResult)
  -> Effect Unit

browserPerfOps :: MuPerfOps
browserPerfOps =
  { newPtrMemo: \cap ->
      let m = newNativePtrMemo cap
      in PtrMemo (\f x -> nativePtrMemoApply m f x)
  , newStrInterner: \cap ->
      let m = newNativeStrInterner cap
      in StrInterner (nativeStrIntern m)
  , joinStrings
  , joinInts
  , escapeJsonString
  , escapeLine
  , unescapeLine
  , splitLines
  , parseNumber: \s ->
      let r = parseNumberImpl s
      in if r.ok then Just r.value else Nothing
  , parseHexInt: \s ->
      let r = parseHexIntImpl s
      in if r.ok then Just r.value else Nothing
  , charFromCode
  , mkCodePointSource: \s ->
      let ncp = newNativeCodePoints s
      in ({ cps: nativeCodePointsArray ncp, slice: nativeCodePointsSlice ncp } :: CodePointSource)
  , codePointsToString
  , isUnicodeLower
  , isUnicodeUpper
  , isUnicodeOp
  , buildDagPlan
  , computeAncestors
  }

toJsDiag :: Diagnostic -> JsDiag
toJsDiag d =
  let
    sp = case d.span of
      Just s -> { line: s.start.line, column: s.start.column, endLine: s.end.line, endColumn: s.end.column }
      Nothing -> { line: 1, column: 1, endLine: 1, endColumn: 1 }
  in
    { severity: case d.severity of
        SevError -> "error"
        SevWarning -> "warning"
    , code: d.code
    , message: d.message
    , line: sp.line
    , column: sp.column
    , endLine: sp.endLine
    , endColumn: sp.endColumn
    }

formatScheme :: Scheme -> String
formatScheme sc =
  let
    forallPart =
      if Array.null sc.vars then ""
      else "forall " <> String.joinWith " " sc.vars <> ". "
    constraintPart =
      if Array.null sc.constraints then ""
      else
        let cs = map (showConstraint emptySubst) sc.constraints
        in if Array.length cs == 1 then fromMaybe "" (Array.head cs) <> " => "
           else "(" <> String.joinWith ", " cs <> ") => "
  in
    forallPart <> constraintPart <> showTy emptySubst sc.ty

type BaseState =
  { ifaces :: Map String ModuleInterface
  , globalEnv :: GlobalEnv
  }

main :: Effect Unit
main = do
  stateRef <- Ref.new ({ ifaces: Map.empty, globalEnv: emptyGlobalEnv } :: BaseState)

  let
    initBase :: Array BaseEntry -> Effect InitResult
    initBase entries =
      case foldl step (Right { ifaces: Map.empty, globalEnv: emptyGlobalEnv, count: 0 }) entries of
        Left err -> pure { ok: false, moduleCount: 0, error: err }
        Right st -> do
          Ref.write { ifaces: st.ifaces, globalEnv: st.globalEnv } stateRef
          pure { ok: true, moduleCount: st.count, error: "" }
      where
      step acc entry = case acc of
        Left err -> Left err
        Right st -> do
          iface <- decodeInterfaceWith browserPerfOps entry.iface
          ge' <-
            if entry.insts == "" then Right st.globalEnv
            else do
              ci <- decodeLocalInstsWith browserPerfOps entry.insts
              Right (extendGlobalEnv ci.localClasses ci.localInstances ci.localNewtypes st.globalEnv)
          Right
            { ifaces: Map.insert entry.modName iface st.ifaces
            , globalEnv: ge'
            , count: st.count + 1
            }

    compileSource :: String -> String -> Effect CompileResult
    compileSource filename source = do
      st <- Ref.read stateRef
      case tokenizeWith browserPerfOps filename source of
        Left err ->
          pure (failResult [ diagnosticFromErrorString Nothing (Just filename) err ])
        Right tokens ->
          case parseModule tokens of
            Left err ->
              pure (failResult [ diagnosticFromErrorString Nothing (Just filename) err ])
            Right surf0 ->
              let
                surf = surf0 { comments = extractLeadingComments source }
                modName = String.joinWith "." surf.name
                directImports = Array.nub (map (\imp -> String.joinWith "." imp.moduleName) surf.imports)
              in
                case checkModuleWithCheckOpts defaultCheckOptions browserPerfOps st.ifaces st.globalEnv filename surf of
                  Left diags -> pure (failResult diags)
                  Right out ->
                    let
                      corefnJson = moduleToJsonWith browserPerfOps out.coreModule
                      types = Array.mapMaybe
                        (\(Tuple name vb) ->
                          if String.take 1 name == "$" then Nothing
                          else Just { name, signature: formatScheme vb.scheme }
                        )
                        (Map.toUnfoldable out.interface.values)
                    in
                      pure
                        { ok: true
                        , moduleName: modName
                        , corefnJson
                        , diagnostics: map toJsDiag out.warnings
                        , types
                        , imports: directImports
                        }

    failResult :: Array Diagnostic -> CompileResult
    failResult diags =
      { ok: false
      , moduleName: ""
      , corefnJson: ""
      , diagnostics: map toJsDiag diags
      , types: []
      , imports: []
      }

  registerMuApi initBase compileSource

