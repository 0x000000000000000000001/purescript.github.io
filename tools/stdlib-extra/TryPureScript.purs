-- | Official TryPureScript-compatible DOM & console rendering DSL.
-- | 100% portable PureScript (no browser-only FFI) so every official
-- | try.purescript.org example compiles cleanly to JS, Rust, Go, Erlang,
-- | Python, PHP, and Chez Scheme while rendering rich HTML live in JS mode.
module TryPureScript
  ( DOM(..)
  , render
  , withConsole
  , text
  , h1
  , h2
  , h3
  , p
  , code
  , indent
  , list
  , link
  ) where

import Prelude

import Data.Foldable (fold)
import Data.String as String
import Data.String.Pattern (Pattern(..), Replacement(..))
import Effect (Effect)
import Effect.Console (log)
import Effect.Exception (catchException, message)

newtype DOM = DOM String

instance Semigroup DOM where
  append (DOM a) (DOM b) = DOM (a <> b)

instance Monoid DOM where
  mempty = DOM ""

escapeHtml :: String -> String
escapeHtml =
  String.replaceAll (Pattern "\"") (Replacement "&quot;")
    <<< String.replaceAll (Pattern ">") (Replacement "&gt;")
    <<< String.replaceAll (Pattern "<") (Replacement "&lt;")
    <<< String.replaceAll (Pattern "&") (Replacement "&amp;")

text :: String -> DOM
text s = DOM (escapeHtml s)

h1 :: DOM -> DOM
h1 (DOM inner) = DOM ("<h1>" <> inner <> "</h1>")

h2 :: DOM -> DOM
h2 (DOM inner) = DOM ("<h2>" <> inner <> "</h2>")

h3 :: DOM -> DOM
h3 (DOM inner) = DOM ("<h3>" <> inner <> "</h3>")

p :: DOM -> DOM
p (DOM inner) = DOM ("<p>" <> inner <> "</p>")

code :: DOM -> DOM
code (DOM inner) = DOM ("<code>" <> inner <> "</code>")

indent :: DOM -> DOM
indent (DOM inner) = DOM ("<div class=\"tryps-indent\">" <> inner <> "</div>")

list :: Array DOM -> DOM
list items =
  DOM ("<ul>" <> fold (map (\(DOM x) -> "<li>" <> x <> "</li>") items) <> "</ul>")

link :: String -> DOM -> DOM
link href (DOM inner) =
  DOM ("<a href=\"" <> escapeHtml href <> "\">" <> inner <> "</a>")

render :: DOM -> Effect Unit
render (DOM html) =
  if html == "" then pure unit
  else log ("__TRYPS_HTML__:" <> html)

withConsole :: Effect Unit -> Effect DOM
withConsole eff = do
  catchException (\err -> log ("Failed: " <> message err)) eff
  pure (DOM "")
