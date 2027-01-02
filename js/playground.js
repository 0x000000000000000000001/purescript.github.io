/**
 * PureScript Act II Live Multi-Backend In-Browser Playground
 * Zero backend servers: runs mu + purescript-backend-optimizer + 11 PureScript
 * compilers (all compiled by purjs) locally inside a Web Worker.
 */
(function () {
  'use strict';

  const ASSET_VERSION = (() => {
    try {
      const s = document.currentScript;
      if (s && s.src) return new URL(s.src, document.baseURI).searchParams.get('v') || '';
    } catch (_) {}
    return '';
  })();

  const TARGETS_META = {
    js: {
      id: 'js',
      name: 'JavaScript',
      compiler: 'purjs',
      origin: 'official',
      originLabel: 'Official',
      badge: 'Official target · purjs',
      badgeKind: 'official',
      color: '#f7df1e',
      rgb: '247, 223, 30',
      lang: 'js',
      note: 'Official PureScript target (compiled in-browser by purjs to ES2022+ ESM and executed live in a sandboxed Worker).',
    },
    erlang: {
      id: 'erlang',
      name: 'Erlang',
      compiler: 'purescript-backend-erl',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · BEAM/OTP (id3as)',
      badgeKind: 'mature',
      color: '#f44b74',
      rgb: '244, 75, 116',
      lang: 'erlang',
      note: 'Community BEAM/OTP backend by id3as (purescript-backend-erl): native Erlang modules, map pattern matching, and binary strings.',
    },
    ruby: {
      id: 'ruby',
      name: 'Ruby',
      compiler: 'puruby',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · Ruby 3.3+/4.x (puruby)',
      badgeKind: 'active',
      color: '#ef4444',
      rgb: '239, 68, 68',
      lang: 'ruby',
      note: 'Community Ruby 3.3+/4.x backend (puruby): YJIT-tuned modules, cooperative Fibers/EventLoop for Aff & HTTP, zero-leak .rb FFI, and RubyGems/Rails interop.',
    },
    rust: {
      id: 'rust',
      name: 'Rust',
      compiler: 'purust',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · Rust (purust)',
      badgeKind: 'active',
      color: '#ff7a3d',
      rgb: '255, 122, 61',
      lang: 'rust',
      note: 'Community native Rust backend (purust): monomorphized enums, borrowed references, and zero-GC native Rust (also powers Tauri 2 --lib crates).',
    },
    java: {
      id: 'java',
      name: 'Java',
      compiler: 'javapurs',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · JVM (javapurs)',
      badgeKind: 'active',
      color: '#f59e0b',
      rgb: '245, 158, 11',
      lang: 'java',
      note: 'Community JVM backend (javapurs): Java 17/21+ sealed ADT interfaces, unboxed scalar workers, typed record shapes, Virtual Threads, and Maven/JVM FFI.',
    },
    scheme: {
      id: 'scheme',
      name: 'Scheme',
      compiler: 'purescm',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · Scheme (purescm)',
      badgeKind: 'mature',
      color: '#34d399',
      rgb: '52, 211, 153',
      lang: 'scheme',
      note: 'Community Chez Scheme backend (purescm): native R6RS Scheme libraries with unboxed flonum arithmetic.',
    },
    wgsl: {
      id: 'wgsl',
      name: 'WGSL',
      compiler: 'purwgsl',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · WebGPU (purwgsl)',
      badgeKind: 'active',
      color: '#38f8c4',
      rgb: '56, 248, 196',
      lang: 'wgsl',
      note: 'Community WebGPU backend (purwgsl): pure PureScript records, ADTs, and monomorphized typeclasses lowered directly to WGSL + .layout.js.',
    },
    go: {
      id: 'go',
      name: 'Go',
      compiler: 'gopurs',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · Go (gopurs)',
      badgeKind: 'active',
      color: '#29d3f2',
      rgb: '41, 211, 242',
      lang: 'go',
      note: 'Community native Go backend (gopurs): flat structs, StringBuilder lowering, and idiomatic Go packages.',
    },
    python: {
      id: 'python',
      name: 'Python',
      compiler: 'pypurs',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · Python (pypurs)',
      badgeKind: 'active',
      color: '#4ea8ff',
      rgb: '78, 168, 255',
      lang: 'python',
      note: 'Community Python 3.12+ backend (pypurs): clean Python modules ready for NumPy, PyTorch, Polars, and uv/venv ecosystems.',
    },
    php: {
      id: 'php',
      name: 'PHP',
      compiler: 'phpurs',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · PHP 8 (phpurs)',
      badgeKind: 'active',
      color: '#a78bfa',
      rgb: '167, 139, 250',
      lang: 'php',
      note: 'Community PHP 8+ backend (phpurs): typed PHP 8 classes and functions for progressive migrations and Composer ecosystems.',
    },
    dotnet: {
      id: 'dotnet',
      name: '.NET (C# & F#)',
      compiler: 'sharpurs',
      origin: 'community',
      originLabel: 'Community',
      badge: 'Community · .NET (sharpurs)',
      badgeKind: 'active',
      color: '#c86bff',
      rgb: '200, 107, 255',
      lang: 'csharp',
      note: 'Community .NET backend (sharpurs): modern typed C# codegen with both C# (.cs) and F# (.fs) FFI, CoreCLR JIT, NativeAOT, and NuGet interop.',
    },
  };

  const TARGET_ALIASES = {
    js: 'js',
    javascript: 'js',
    purjs: 'js',
    erlang: 'erlang',
    erl: 'erlang',
    purerl: 'erlang',
    'backend-erl': 'erlang',
    'purescript-backend-erl': 'erlang',
    ruby: 'ruby',
    rb: 'ruby',
    puruby: 'ruby',
    rails: 'ruby',
    rust: 'rust',
    rs: 'rust',
    purust: 'rust',
    java: 'java',
    jvm: 'java',
    javapurs: 'java',
    scheme: 'scheme',
    scm: 'scheme',
    purescm: 'scheme',
    pscm: 'scheme',
    wgsl: 'wgsl',
    webgpu: 'wgsl',
    gpu: 'wgsl',
    purwgsl: 'wgsl',
    go: 'go',
    golang: 'go',
    gopurs: 'go',
    python: 'python',
    py: 'python',
    pypurs: 'python',
    php: 'php',
    phpurs: 'php',
    dotnet: 'dotnet',
    '.net': 'dotnet',
    csharp: 'dotnet',
    cs: 'dotnet',
    fsharp: 'dotnet',
    fs: 'dotnet',
    sharpurs: 'dotnet',
  };

  function normalizeTargetId(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const key = raw.trim().toLowerCase();
    return TARGET_ALIASES[key] || null;
  }

  const PRESETS = [
    // Act II showcase examples
    {
      id: 'adts',
      group: 'act2',
      label: 'ADTs & Row Poly',
      defaultTarget: 'js',
      desc: 'One PureScript module compiled live across JS, Rust, Go, Java, .NET (C# & F#), Erlang, Ruby, Python, PHP, Scheme, and WGSL.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)

data Shape
  = Circle Number
  | Rect Number Number

area :: Shape -> Number
area = case _ of
  Circle r -> 3.141592653589793 * r * r
  Rect w h -> w * h

-- Row-polymorphic: accepts any record containing a \`name\` field
greet :: forall r. { name :: String | r } -> String
greet user = "Hello, " <> user.name <> "!"

main :: Effect Unit
main = do
  let disk = Circle 3.0
  let panel = Rect 4.0 6.5
  log (greet { name: "PureScript", role: "multi-target" })
  log ("Circle area = " <> show (area disk))
  log ("Rect area   = " <> show (area panel))
`,
    },
    {
      id: 'fusion',
      group: 'act2',
      label: 'ADTs & Loop Fusion',
      defaultTarget: 'js',
      desc: 'ADTs, row polymorphism, and a declarative foldl/map/filter pipeline compiled into clean target code.',
      code: `module Main where

import Prelude
import Data.Array (filter)
import Data.Foldable (foldl)
import Effect (Effect)
import Effect.Console (log)

data Shape
  = Circle Number
  | Rect Number Number

area :: Shape -> Number
area = case _ of
  Circle r -> 3.141592653589793 * r * r
  Rect w h -> w * h

-- Compiled into a flat loop (zero intermediate arrays)
sumDoubled :: Array Int -> Int
sumDoubled xs = foldl (+) 0 (map (_ * 2) (filter (_ > 10) xs))

-- Row-polymorphic: accepts any record containing a \`name\` field
greet :: forall r. { name :: String | r } -> String
greet user = "Hello, " <> user.name <> "!"

main :: Effect Unit
main = do
  log (greet { name: "PureScript", role: "multi-target" })
  log ("Circle area = " <> show (area (Circle 3.0)))
  log ("Rect area   = " <> show (area (Rect 4.0 6.5)))
  log ("sumDoubled  = " <> show (sumDoubled [ 4, 12, 7, 25, 11 ]))
`,
    },
    {
      id: 'gpu',
      group: 'act2',
      label: 'Live GPU Shader (purwgsl)',
      defaultTarget: 'wgsl',
      desc: 'Edit pure PureScript below: compiles live to WebGPU WGSL and runs side-by-side on GPU or CPU JS.',
      code: `module PrismLab where

import Prelude
import Purwgsl.Vec (Vec2(..), Vec3, Vec4, add3, clamp3, dot3, length2, mix3, scale3, vec2, vec3, vec4)
import Purwgsl.Math as Math

-- Sum ADT lowered to a bare u32 switch in WGSL
data Palette
  = Crystal
  | Ember
  | Plasma

type Params =
  { time :: Number
  , aspect :: Number
  , mouse :: Vec2
  , accent :: Vec3
  , pulse :: Number
  , targetIdx :: Number
  , palette :: Palette
  }

paletteColor :: Palette -> Number -> Vec3
paletteColor pal t = case pal of
  Crystal -> vec3 (0.35 + 0.55 * Math.sin t) (0.65 + 0.35 * Math.cos (t * 0.8)) (0.95)
  Ember   -> vec3 (0.98) (0.42 + 0.38 * Math.sin t) (0.18 + 0.25 * Math.cos t)
  Plasma  -> vec3 (0.25 + 0.65 * Math.cos t) (0.92) (0.78 + 0.22 * Math.sin (t * 1.4))

-- Pure PureScript fragment shader: runs identically on GPU (WGSL) and CPU (JS)!
shadePixel :: Params -> Vec2 -> Vec4
shadePixel p uv = case uv of
  Vec2 u v ->
    let
      x = (u - 0.5) * p.aspect * 2.0
      y = (0.5 - v) * 2.0
      r = length2 (vec2 x y)
      ang = Math.atan2 y x
      facets = Math.abs (Math.sin (ang * 6.0 + p.time * 0.7))
      ring = Math.exp (0.0 - Math.abs (r - (0.52 + 0.08 * Math.sin (p.time * 1.4 + ang * 3.0))) * 14.0)
      core = Math.exp (0.0 - r * r * 3.8)
      beam = Math.exp (0.0 - Math.abs (y - 0.16 * Math.sin (x * 4.5 - p.time * 2.1)) * 12.0) * Math.smoothstep 0.0 0.7 (x + 0.6)
      base = paletteColor p.palette (ang * 2.0 - p.time * 1.2 + r * 3.5)
      bg = vec3 0.031 0.043 0.078
      lit = add3 (scale3 (core * 0.7 + ring * 0.95 + facets * 0.18 * core) base) (scale3 (beam * 0.85) p.accent)
      col = clamp3 (add3 bg (mix3 lit base 0.25)) (vec3 0.0 0.0 0.0) (vec3 1.0 1.0 1.0)
      cx = dot3 col (vec3 1.0 0.0 0.0)
      cy = dot3 col (vec3 0.0 1.0 0.0)
      cz = dot3 col (vec3 0.0 0.0 1.0)
    in
      vec4 cx cy cz 1.0
`,
    },
    {
      id: 'desktop',
      group: 'act2',
      label: 'Native Desktop Core (Tauri 2)',
      defaultTarget: 'rust',
      desc: 'Pure PureScript domain core compiled to a native Rust crate (purust --lib) inside Tauri 2 or to JS in the browser.',
      code: `module DesktopCore where

import Prelude
import Data.Array as Array
import Data.Foldable (foldl)
import Effect (Effect)
import Effect.Console (log)

type BoardPart =
  { label :: String
  , widthMm :: Int
  , heightMm :: Int
  }

type CutSummary =
  { parts :: Int
  , totalAreaCm2 :: Int
  , kerfAllowanceMm :: Int
  }

-- Pure domain core: compiles into an embedded native Rust crate
-- (purust --lib + Tauri 2) or directly to JS in the static Web build.
computeCutSummary :: Int -> Array BoardPart -> CutSummary
computeCutSummary bladeKerfMm parts =
  let
    areaMm2 = foldl (\\acc p -> acc + p.widthMm * p.heightMm) 0 parts
    n = Array.length parts
  in
    { parts: n
    , totalAreaCm2: areaMm2 / 100
    , kerfAllowanceMm: n * bladeKerfMm
    }

main :: Effect Unit
main = do
  let cabinet =
        [ { label: "Side Left",  widthMm: 600, heightMm: 800 }
        , { label: "Side Right", widthMm: 600, heightMm: 800 }
        , { label: "Top Shelf",  widthMm: 564, heightMm: 580 }
        ]
  let summary = computeCutSummary 3 cabinet
  log ("Native core -> " <> show summary.parts <> " parts, " <> show summary.totalAreaCm2 <> " cm2 (kerf " <> show summary.kerfAllowanceMm <> " mm)")
`,
    },
    {
      id: 'safety',
      group: 'act2',
      label: 'Type Safety Live',
      defaultTarget: 'erlang',
      desc: 'Real mu typechecker & exhaustivity checks in milliseconds. Uncomment a line below to see live errors.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)

data OrderState
  = Draft
  | Paid Int
  | Shipped String

describeOrder :: OrderState -> String
describeOrder = case _ of
  Draft -> "Waiting for checkout"
  Paid cents -> "Paid (" <> show cents <> " cents)"
  Shipped tracking -> "In transit: " <> tracking
  -- Try deleting the \`Shipped\` branch above: mu catches PartialCase immediately!

-- Try uncommenting the lines below to trigger a real TypesDoNotUnify error:
-- broken :: Int
-- broken = "not an integer"

main :: Effect Unit
main = do
  log (describeOrder Draft)
  log (describeOrder (Paid 4200))
  log (describeOrder (Shipped "PS-4200"))
`,
    },
    {
      id: 'hero',
      group: 'act2',
      label: 'Edit Hero Prism Live!',
      defaultTarget: 'wgsl',
      desc: 'Loads the actual hero/PrismHero.purs powering the top of this page. Edit it and click "Apply to Hero"!',
      fetchUrl: 'hero/PrismHero.purs',
      code: '-- Loading hero/PrismHero.purs...\n',
    },

    // Official try.purescript.org examples (verbatim, running with zero server across all backends!)
    {
      id: 'try-main',
      group: 'official',
      officialFile: 'Main.purs',
      label: 'Welcome',
      defaultTarget: 'js',
      desc: 'Official try.purescript.org welcome page rendered live via TryPureScript DOM DSL (and compilable to Rust, Go, Java, .NET, Erlang, Ruby, Python, PHP, Scheme).',
      code: `module Main where

import Prelude

import Data.Foldable (fold)
import Effect (Effect)
import TryPureScript (h1, h2, p, text, list, indent, link, render, code)

main :: Effect Unit
main =
  render $ fold
    [ h1 (text "Try PureScript!")
    , p (text "Try out the examples below, or create your own!")
    , h2 (text "Examples")
    , list (map fromExample examples)
    , h2 (text "Share Your Code")
    , p (text "The contents of the text editor are stored in the URL. To share your code you can simply copy the URL.")
    , p (text "Additionally, a PureScript file can be loaded from GitHub from a gist or a repository. To share code using a gist, include the gist ID in the URL as follows:")
    , indent (p (code (text "  ?gist=<gist id>")))
    , p (fold
        [ text "The gist should contain PureScript module named "
        , code (text "Main")
        , text " in a file named "
        , code (text "Main.purs")
        , text " containing your PureScript code."
        ])
    , p (text "To share code from a repository, include the path to the source file as follows:")
    , indent (p (code (text "  ?github=/<owner>/<repo>/<branch or tag>/<file>.purs")))
    ]
  where
  fromExample { title, source } =
    link ("https://github.com/purescript/trypurescript/master/client/examples/" <> source) (text title)

  examples =
    [ { title: "Algebraic Data Types", source: "ADTs.purs" }
    , { title: "Loops", source: "Loops.purs" }
    , { title: "Operators", source: "Operators.purs" }
    , { title: "Records", source: "Records.purs" }
    , { title: "Recursion", source: "Recursion.purs" }
    , { title: "Do Notation", source: "DoNotation.purs" }
    , { title: "Type Classes", source: "TypeClasses.purs" }
    , { title: "Generic Programming", source: "Generic.purs" }
    , { title: "QuickCheck", source: "QuickCheck.purs" }
    ]
`,
    },
    {
      id: 'try-adts',
      group: 'official',
      officialFile: 'ADTs.purs',
      label: 'Algebraic Data Types',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: deriving Eq/Ord for custom ADTs and using them as Data.Map keys.',
      code: `module Main where

import Prelude

import Effect (Effect)
import Effect.Console (logShow)
import Data.Map (Map, lookup, singleton)
import TryPureScript (render, withConsole)

-- | A Name consists of a first name and a last name
data Name = Name String String

-- | With compiler versions >= 0.8.2, we can derive
-- | instances for Eq and Ord, making names comparable.
derive instance eqName :: Eq Name
derive instance ordName :: Ord Name

-- | The Ord instance allows us to use Names as the
-- | keys in a Map.
phoneBook :: Map Name String
phoneBook = singleton (Name "John" "Smith") "555-555-1234"

main :: Effect Unit
main = render =<< withConsole do
  logShow (lookup (Name "John" "Smith") phoneBook)
`,
    },
    {
      id: 'try-loops',
      group: 'official',
      officialFile: 'Loops.purs',
      label: 'Loops',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: descending range iteration with Data.Foldable.for_.',
      code: `module Main where

import Prelude

import Effect (Effect)
import Effect.Console (log)
import Data.Array ((..))
import Data.Foldable (for_)
import TryPureScript (render, withConsole)

main :: Effect Unit
main = render =<< withConsole do
  for_ (10 .. 1) \\n -> log (show n <> "...")
  log "Lift off!"
`,
    },
    {
      id: 'try-operators',
      group: 'official',
      officialFile: 'Operators.purs',
      label: 'Operators',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: defining custom infix operator aliases.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)
import TryPureScript (render, withConsole)

type FilePath = String

subdirectory :: FilePath -> FilePath -> FilePath
subdirectory p1 p2 = p1 <> "/" <> p2

-- Functions can be given an infix alias
-- The generated code will still use the original function name
infixl 5 subdirectory as </>

filepath :: FilePath
filepath = "usr" </> "local" </> "bin"

main :: Effect Unit
main = render =<< withConsole do
  log filepath
`,
    },
    {
      id: 'try-records',
      group: 'official',
      officialFile: 'Records.purs',
      label: 'Records',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: row-polymorphic records accepting extra fields safely.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)
import TryPureScript (render, withConsole)

-- We can write functions which require certain record labels...
showPerson :: forall r. { firstName :: String, lastName :: String | r } -> String
showPerson o = o.lastName <> ", " <> o.firstName

-- ... but we are free to call those functions with any
-- additional arguments, such as "age" here.
main :: Effect Unit
main = render =<< withConsole do
  log $ showPerson
    { firstName: "John"
    , lastName: "Smith"
    , age: 30
    }
`,
    },
    {
      id: 'try-recursion',
      group: 'official',
      officialFile: 'Recursion.purs',
      label: 'Recursion',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: mutually recursive functions across targets.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (logShow)
import TryPureScript (render, withConsole)

isOdd :: Int -> Boolean
isOdd 0 = false
isOdd n = isEven (n - 1)

isEven :: Int -> Boolean
isEven 0 = true
isEven n = isOdd (n - 1)

main :: Effect Unit
main = render =<< withConsole do
  logShow $ isEven 1000
  logShow $ isEven 1001
`,
    },
    {
      id: 'try-do',
      group: 'official',
      officialFile: 'DoNotation.purs',
      label: 'Do Notation',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: array comprehension finding Pythagorean triples with guard.',
      code: `module Main where

import Prelude
import Control.MonadPlus (guard)
import Effect (Effect)
import Effect.Console (logShow)
import Data.Array ((..))
import Data.Foldable (for_)
import TryPureScript (render, withConsole)

-- Find Pythagorean triples using an array comprehension.
triples :: Int -> Array (Array Int)
triples n = do
  z <- 1 .. n
  y <- 1 .. z
  x <- 1 .. y
  guard $ x * x + y * y == z * z
  pure [x, y, z]

main :: Effect Unit
main = render =<< withConsole do
  for_ (triples 20) logShow
`,
    },
    {
      id: 'try-typeclasses',
      group: 'official',
      officialFile: 'TypeClasses.purs',
      label: 'Type Classes',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: type-safe variadic printf built purely with type classes.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)
import TryPureScript (render, withConsole)

-- A type class for types which can be used with
-- string interpolation.
class Interpolate a where
  interpolate :: a -> String

instance interpolateString :: Interpolate String where
  interpolate = identity

instance interpolateInt :: Interpolate Int where
  interpolate = show

-- A type class for printf functions
-- (each list of argument types will define a type class instance)
class Printf r where
  printfWith :: String -> r

-- An instance for no function arguments
-- (just return the accumulated string)
instance printfString :: Printf String where
  printfWith = identity

-- An instance for adding another argument whose
-- type is an instance of Interpolate
instance printfShow :: (Interpolate a, Printf r) => Printf (a -> r) where
  printfWith s a = printfWith (s <> interpolate a)

-- Our generic printf function
printf :: forall r. (Printf r) => r
printf = printfWith ""

-- Now we can create custom formatters using different argument
-- types
debug :: String -> Int -> String -> String
debug uri status msg = printf "[" uri "] " status ": " msg

main :: Effect Unit
main = render =<< withConsole do
  log $ debug "http://www.purescript.org" 200 "OK"
  log $ debug "http://bad.purescript.org" 404 "Not found"
`,
    },
    {
      id: 'try-generic',
      group: 'official',
      officialFile: 'Generic.purs',
      label: 'Generic Programming',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: deriving Generic instances for genericShow, genericEq, and genericCompare.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (logShow)
import Data.Generic.Rep (class Generic)
import Data.Eq.Generic (genericEq)
import Data.Ord.Generic (genericCompare)
import Data.Show.Generic (genericShow)
import TryPureScript (render, withConsole)

data Address = Address
  { city  :: String
  , state :: String
  }

data Person = Person
  { first   :: String
  , last    :: String
  , address :: Address
  }

-- Generic instances can be derived by the compiler,
-- using the derive keyword:
derive instance genericAddress :: Generic Address _

derive instance genericPerson :: Generic Person _

-- Now we can write instances for standard type classes
-- (Show, Eq, Ord) by using standard definitions
instance showAddress :: Show Address where
  show = genericShow

instance eqAddress :: Eq Address where
  eq = genericEq

instance ordAddress :: Ord Address where
  compare = genericCompare

instance showPerson :: Show Person where
  show = genericShow

instance eqPerson :: Eq Person where
  eq = genericEq

instance ordPerson :: Ord Person where
  compare = genericCompare

main :: Effect Unit
main = render =<< withConsole do
  logShow $ Person
    { first: "John"
    , last: "Smith"
    , address: Address
        { city: "Faketown"
        , state: "CA"
        }
    }
`,
    },
    {
      id: 'try-quickcheck',
      group: 'official',
      officialFile: 'QuickCheck.purs',
      label: 'QuickCheck',
      defaultTarget: 'js',
      desc: 'Official Try PureScript example: real purescript-quickcheck property testing running live in your browser.',
      code: `module Main where

import Prelude
import Data.Array (sort)
import Effect (Effect)
import Test.QuickCheck (quickCheck, (===))
import TryPureScript (render, withConsole, h1, h2, p, text)

main :: Effect Unit
main = do
  render $ h1 $ text "QuickCheck"
  render $ p $ text """QuickCheck is a Haskell library which allows us to assert properties
hold for our functions. QuickCheck uses type classes to generate
random test cases to verify those properties.
purescript-quickcheck is a port of parts of the QuickCheck library to
PureScript."""
  render $ h2 $ text "Sort function is idempotent"
  render =<< withConsole do
    quickCheck \\(xs :: Array Int) -> sort (sort xs) === sort xs
  render $ h2 $ text "Every array is sorted"
  render $ p $ text "This test should fail on some array which is not sorted"
  render =<< withConsole do
    quickCheck \\(xs :: Array Int) -> sort xs === xs
`,
    },
  ];

  const BRACE_LANGS = new Set(['rust', 'go', 'js', 'php', 'wgsl', 'java', 'csharp']);

  // Lightweight, semantics-preserving target code formatter (enabled by default, toggleable to raw output)
  function expandLongBraceLine(line, lang) {
    if (line.length < 150) return [line];
    const trimmed = line.trim();
    if (/^\s*for\b/.test(trimmed)) return [line];

    let out = '';
    let inStr = false;
    let strCh = '';
    let inBlockComment = false;
    let didSplit = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = line[i + 1] || '';

      if (inBlockComment) {
        out += ch;
        if (ch === '*' && next === '/') {
          out += next;
          i++;
          inBlockComment = false;
        }
        continue;
      }
      if (inStr) {
        out += ch;
        if (ch === '\\' && next) {
          out += next;
          i++;
        } else if (ch === strCh) {
          inStr = false;
        }
        continue;
      }
      if (ch === '/' && next === '/') {
        out += line.slice(i);
        break;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        out += '/*';
        i++;
        continue;
      }
      if (ch === '"' || ch === '`' || (ch === "'" && lang !== 'rust')) {
        inStr = true;
        strCh = ch;
        out += ch;
        continue;
      }

      // Break dense inline collections of blocks like `vec![{ ... }, { ... }]`
      if (ch === ',' && next === ' ' && line[i + 2] === '{') {
        out += ',\n';
        i++; // skip space
        didSplit = true;
        continue;
      }
      if (ch === '[' && next === '{' && line.length > 220) {
        out += '[\n';
        didSplit = true;
        continue;
      }
      if (ch === '}' && next === ']' && didSplit) {
        out += '}\n]';
        i++;
        continue;
      }
      out += ch;
    }

    return didSplit ? out.split('\n') : [line];
  }

  function formatTargetCode(rawCode, lang) {
    if (!rawCode) return '';
    const normalized = rawCode
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((l) => l.replace(/[ \t]+$/, ''));

    // Strip leading & trailing blank lines
    while (normalized.length && normalized[0] === '') normalized.shift();
    while (normalized.length && normalized[normalized.length - 1] === '') normalized.pop();

    if (!BRACE_LANGS.has(lang)) {
      // Preserve significant indentation (Python, Ruby, Scheme, Erlang); collapse extra blank lines only
      const compact = [];
      let prevBlank = false;
      for (let i = 0; i < normalized.length; i++) {
        const isBlank = normalized[i] === '';
        if (isBlank && prevBlank) continue;
        compact.push(normalized[i]);
        prevBlank = isBlank;
      }
      return compact.join('\n');
    }

    // Expand extremely long single-line block arrays (e.g. vec![{...}, {...}])
    const expanded = [];
    for (let i = 0; i < normalized.length; i++) {
      const parts = expandLongBraceLine(normalized[i], lang);
      for (let j = 0; j < parts.length; j++) expanded.push(parts[j]);
    }

    // Re-indent cleanly by real brace/bracket/paren stack outside strings and comments
    const indented = [];
    const stack = []; // entries: { ch: '{'|'['|'(', delta: 0|1, fromLine: number }
    const MATCH_OPEN = { '}': '{', ']': '[', ')': '(' };
    let depth = 0;
    let inBlockComment = false;
    let inBacktick = false;

    for (let i = 0; i < expanded.length; i++) {
      const rawLine = expanded[i];
      if (inBacktick) {
        indented.push(rawLine);
        for (let j = 0; j < rawLine.length; j++) {
          if (rawLine[j] === '\\') { j++; continue; }
          if (rawLine[j] === '`') { inBacktick = false; break; }
        }
        continue;
      }

      const trimmed = rawLine.trim();
      if (trimmed === '') {
        indented.push('');
        continue;
      }

      const lineStartDepth = depth;
      const pushedThisLine = [];
      let leadingCloseDelta = 0;
      let sawCode = false;
      let inStr = false;
      let strCh = '';

      for (let j = 0; j < trimmed.length; j++) {
        const ch = trimmed[j];
        const next = trimmed[j + 1] || '';

        if (inBlockComment) {
          if (ch === '*' && next === '/') {
            inBlockComment = false;
            j++;
          }
          continue;
        }
        if (inStr) {
          if (ch === '\\') { j++; continue; }
          if (ch === strCh) inStr = false;
          continue;
        }
        if (ch === '/' && next === '/') break;
        if (ch === '/' && next === '*') {
          inBlockComment = true;
          j++;
          continue;
        }
        if (ch === '`') {
          sawCode = true;
          let closed = false;
          for (let k = j + 1; k < trimmed.length; k++) {
            if (trimmed[k] === '\\') { k++; continue; }
            if (trimmed[k] === '`') { j = k; closed = true; break; }
          }
          if (!closed) { inBacktick = true; break; }
          continue;
        }
        if (ch === '"' || (ch === "'" && lang !== 'rust')) {
          sawCode = true;
          inStr = true;
          strCh = ch;
          continue;
        }

        if (ch === '}' || ch === ']' || ch === ')') {
          const expected = MATCH_OPEN[ch];
          if (stack.length > 0 && stack[stack.length - 1].ch === expected) {
            const popped = stack.pop();
            if (popped.fromLine === i) {
              const idx = pushedThisLine.lastIndexOf(popped);
              if (idx >= 0) pushedThisLine.splice(idx, 1);
            } else {
              depth = Math.max(0, depth - popped.delta);
              if (!sawCode) leadingCloseDelta += popped.delta;
            }
          }
        } else if (ch === '{' || ch === '[' || ch === '(') {
          sawCode = true;
          const entry = { ch, delta: 0, fromLine: i };
          stack.push(entry);
          pushedThisLine.push(entry);
        } else if (ch !== ' ' && ch !== '\t' && ch !== ',' && ch !== ';') {
          sawCode = true;
        }
      }

      if (pushedThisLine.length > 0) {
        pushedThisLine[pushedThisLine.length - 1].delta = 1;
        depth += 1;
      }

      let lineDepth = Math.max(0, lineStartDepth - leadingCloseDelta);
      if (lang === 'go' && /^(?:case\b.*:|default\s*:)/.test(trimmed) && lineDepth > 0) {
        lineDepth -= 1;
      }
      const indentUnit = lang === 'go' ? '\t' : '  ';
      indented.push(indentUnit.repeat(lineDepth) + trimmed);
    }

    // Remove redundant blank lines: multiple blanks, blank right after `{`/`[`/`(`, blank right before `}`/`]`/`)`
    const cleaned = [];
    for (let i = 0; i < indented.length; i++) {
      const line = indented[i];
      if (line === '') {
        const prev = cleaned.length ? cleaned[cleaned.length - 1] : '';
        const next = i + 1 < indented.length ? indented[i + 1] : '';
        if (prev === '' || /[\{\[\(]$/.test(prev.trim()) || /^[\}\]\)]/.test(next.trim())) {
          continue;
        }
      }
      cleaned.push(line);
    }
    while (cleaned.length && cleaned[0] === '') cleaned.shift();
    while (cleaned.length && cleaned[cleaned.length - 1] === '') cleaned.pop();
    return cleaned.join('\n');
  }

  // Lightweight zero-dep syntax highlighter for clean dark theme readability
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightPureScript(code, diagByLine, activeLine) {
    if (!code) return '\n';
    const tokenRe =
      /(--[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[A-Z][A-Za-z0-9_']*)|\b(module|where|import|as|hiding|data|type|newtype|class|instance|derive|forall|case|of|let|in|if|then|else|do|ado|foreign|infix|infixl|infixr)\b|\b([A-Z][A-Za-z0-9_']*)\b|\b(\d+(?:\.\d+)?)\b|(::|->|=>|<-|<>|\||\\)/g;
    const lines = code.split('\n');
    const out = new Array(lines.length);
    let inTriple = false;

    const highlightSegment = (seg) => {
      let html = '';
      let lastIdx = 0;
      tokenRe.lastIndex = 0;
      let m;
      while ((m = tokenRe.exec(seg)) !== null) {
        if (m.index > lastIdx) html += escapeHtml(seg.slice(lastIdx, m.index));
        const tok = escapeHtml(m[0]);
        if (m[1]) html += '<span class="tk-c">' + tok + '</span>';
        else if (m[2]) html += '<span class="tk-s">' + tok + '</span>';
        else if (m[3]) html += '<span class="tk-a">' + tok + '</span>';
        else if (m[4]) html += '<span class="tk-k">' + tok + '</span>';
        else if (m[5]) html += '<span class="tk-t">' + tok + '</span>';
        else if (m[6]) html += '<span class="tk-n">' + tok + '</span>';
        else if (m[7]) html += '<span class="tk-o">' + tok + '</span>';
        else html += tok;
        lastIdx = tokenRe.lastIndex;
      }
      if (lastIdx < seg.length) html += escapeHtml(seg.slice(lastIdx));
      return html;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let html = '';
      let pos = 0;
      while (pos < line.length) {
        if (inTriple) {
          const endIdx = line.indexOf('"""', pos);
          if (endIdx < 0) {
            html += '<span class="tk-s">' + escapeHtml(line.slice(pos)) + '</span>';
            pos = line.length;
          } else {
            html += '<span class="tk-s">' + escapeHtml(line.slice(pos, endIdx + 3)) + '</span>';
            pos = endIdx + 3;
            inTriple = false;
          }
        } else {
          const startIdx = line.indexOf('"""', pos);
          if (startIdx < 0) {
            html += highlightSegment(line.slice(pos));
            pos = line.length;
          } else {
            html += highlightSegment(line.slice(pos, startIdx));
            const closeIdx = line.indexOf('"""', startIdx + 3);
            if (closeIdx < 0) {
              html += '<span class="tk-s">' + escapeHtml(line.slice(startIdx)) + '</span>';
              pos = line.length;
              inTriple = true;
            } else {
              html += '<span class="tk-s">' + escapeHtml(line.slice(startIdx, closeIdx + 3)) + '</span>';
              pos = closeIdx + 3;
            }
          }
        }
      }
      const lineNo = i + 1;
      const sev = diagByLine && diagByLine.get(lineNo);
      const isCur = activeLine === lineNo;
      if (sev || isCur) {
        const cls = (sev ? ` is-${sev}` : '') + (isCur ? ' is-caret' : '');
        out[i] = `<span class="pg-hl-line${cls}">${html || ' '}</span>`;
      } else {
        out[i] = html;
      }
    }
    return out.join('\n') + '\n';
  }

  function highlightCode(code, lang) {
    if (!code) return '';
    const kwByLang = {
      js: /\b(import|export|from|const|let|var|function|return|if|else|for|while|switch|case|default|break|continue|new|typeof|instanceof|throw|try|catch|class|extends|true|false|null|undefined)\b/g,
      rust: /\b(pub|fn|let|mut|struct|enum|impl|trait|for|in|match|if|else|while|loop|return|use|mod|crate|type|where|const|static|ref|move|as|true|false|Self|self|unsafe)\b/g,
      go: /\b(package|import|func|type|struct|interface|var|const|if|else|for|range|switch|case|default|return|break|continue|go|defer|select|map|chan|true|false|nil)\b/g,
      erlang: /\b(case|of|end|fun|begin|when|if|receive|after|try|catch|true|false|andalso|orelse|not|div|rem|band|bor|bxor|bsl|bsr)\b/g,
      ruby: /\b(def|end|module|class|do|if|elsif|else|unless|then|while|until|for|in|case|when|return|break|next|begin|rescue|ensure|raise|yield|lambda|proc|require|require_relative|include|extend|attr_reader|true|false|nil|self|super|and|or|not)\b/g,
      python: /\b(def|class|return|if|elif|else|for|in|while|import|from|as|lambda|try|except|raise|pass|break|continue|with|yield|None|True|False|and|or|not|is)\b/g,
      php: /\b(namespace|use|final|class|public|private|protected|function|return|if|else|elseif|for|foreach|while|switch|case|default|throw|new|const|match|fn|true|false|null|instanceof|static)\b/g,
      java: /\b(package|import|public|private|protected|static|final|sealed|permits|class|interface|record|extends|implements|return|if|else|for|while|switch|case|default|break|continue|new|instanceof|throw|try|catch|true|false|null|this|super|var)\b/g,
      csharp: /\b(using|namespace|public|private|protected|internal|static|readonly|sealed|abstract|override|virtual|class|struct|interface|record|return|if|else|for|foreach|while|switch|case|default|break|continue|new|is|as|in|out|ref|throw|try|catch|true|false|null|this|base|var|unchecked|checked|typeof|nameof|yield)\b/g,
      wgsl: /\b(struct|fn|var|let|const|if|else|for|while|loop|switch|case|default|return|break|continue|override|enable|true|false|uniform|storage|read_write|read|workgroup)\b/g,
      scheme: /\b(library|export|import|prefix|define|lambda|let|let\*|cond|if|else|begin|define-record-type|fields|immutable|set!)\b/g,
      purescript: /\b(module|where|import|as|data|type|newtype|class|instance|derive|forall|case|of|let|in|if|then|else|do|ado|foreign|infix|infixl|infixr)\b/g,
    };

    const commentRe =
      (lang === 'python' || lang === 'ruby') ? /(#.*$)/gm
      : lang === 'erlang' ? /(%.*$)/gm
      : lang === 'scheme' ? /(;.*$)/gm
      : lang === 'purescript' ? /(--.*$)/gm
      : /(\/\/.*$)/gm;

    // Tokenize line by line to preserve comments & strings cleanly without nested spans
    const lines = code.split('\n');
    const kwRe = kwByLang[lang] || kwByLang.js;
    const out = new Array(lines.length);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Split single-line comments cleanly outside strings
      let commentStart = -1;
      let inStr = false;
      let strCh = '';
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        if (inStr) {
          if (ch === '\\') { j++; continue; }
          if (ch === strCh) inStr = false;
          continue;
        }
        if (ch === '"' || (ch === "'" && lang !== 'rust' && lang !== 'erlang' && lang !== 'purescript' && lang !== 'scheme')) {
          inStr = true;
          strCh = ch;
          continue;
        }
        if (
          ((lang === 'python' || lang === 'ruby') && ch === '#') ||
          (lang === 'erlang' && ch === '%') ||
          (lang === 'scheme' && ch === ';') ||
          (lang === 'purescript' && ch === '-' && line[j + 1] === '-') ||
          (lang !== 'python' && lang !== 'ruby' && lang !== 'erlang' && lang !== 'scheme' && lang !== 'purescript' && ch === '/' && line[j + 1] === '/')
        ) {
          commentStart = j;
          break;
        }
      }

      const codePart = commentStart >= 0 ? line.slice(0, commentStart) : line;
      const commentPart = commentStart >= 0 ? line.slice(commentStart) : '';

      // Protect string literals (and Ruby symbols) with numeric placeholders
      const strings = [];
      const strRe = lang === 'ruby' ? /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g : /"(?:\\.|[^"\\])*"/g;
      let masked = codePart.replace(strRe, (m) => {
        const idx = strings.length;
        strings.push('<span class="tk-s">' + escapeHtml(m) + '</span>');
        return '\u0001' + idx + '\u0002';
      });
      if (lang === 'ruby') {
        masked = masked.replace(/(^|[^:]):([A-Za-z_][A-Za-z0-9_?!]*)/g, (_, pre, sym) => {
          const idx = strings.length;
          strings.push('<span class="tk-a">:' + escapeHtml(sym) + '</span>');
          return pre + '\u0001' + idx + '\u0002';
        });
      }
      masked = escapeHtml(masked);
      if (lang === 'ruby') {
        masked = masked.replace(kwRe, '<span class="tk-k">$1</span>');
        masked = masked.replace(/\b([A-Z][A-Za-z0-9_]*)\b/g, '<span class="tk-t">$1</span>');
      } else {
        if (lang === 'wgsl') {
          masked = masked.replace(/@[a-zA-Z_][a-zA-Z0-9_]*/g, '<span class="tk-a">$&</span>');
          masked = masked.replace(/\b(f32|i32|u32|bool|vec2|vec3|vec4|mat2x2|mat3x3|mat4x4|array)\b/g, '<span class="tk-t">$1</span>');
        } else if (lang === 'erlang') {
          masked = masked.replace(/^(-[a-z_]+)/, '<span class="tk-a">$1</span>');
        } else if (lang === 'rust') {
          masked = masked.replace(/(#!?\[[^\]]+\])/g, '<span class="tk-a">$1</span>');
          masked = masked.replace(/\b(f64|f32|i64|i32|u32|usize|bool|String|Vec|Option|Result|Rc)\b/g, '<span class="tk-t">$1</span>');
        } else if (lang === 'go') {
          masked = masked.replace(/\b(float64|float32|int64|int32|uint32|int|string|bool|byte|any)\b/g, '<span class="tk-t">$1</span>');
        } else if (lang === 'java') {
          masked = masked.replace(/@[A-Za-z_][A-Za-z0-9_]*/g, '<span class="tk-a">$&</span>');
          masked = masked.replace(/\b(int|double|long|boolean|char|byte|short|float|void|String|Object|Integer|Double|Boolean|Character|Map|List|Function|Supplier|RuntimeException)\b/g, '<span class="tk-t">$1</span>');
        } else if (lang === 'csharp') {
          masked = masked.replace(/^(\s*)(\[(?:global::)?[A-Za-z_][^\]]*\])/, '$1<span class="tk-a">$2</span>');
          masked = masked.replace(/\b(int|double|long|bool|char|byte|short|float|decimal|void|string|object|Func|Action|Task|Dictionary|List|IEnumerable|IReadOnlyDictionary|Exception)\b/g, '<span class="tk-t">$1</span>');
        }
        masked = masked.replace(kwRe, '<span class="tk-k">$1</span>');
      }
      masked = masked.replace(/\u0001(\d+)\u0002/g, (_, idx) => strings[Number(idx)]);

      out[i] = masked + (commentPart ? '<span class="tk-c">' + escapeHtml(commentPart) + '</span>' : '');
    }
    void commentRe;
    return out.join('\n');
  }

  // URL hash encoding/decoding (shareable snippets with zero database!)
  function toBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function encodeShareState(payload) {
    const raw = new TextEncoder().encode(JSON.stringify(payload));
    if (typeof CompressionStream !== 'undefined') {
      const cs = new CompressionStream('deflate-raw');
      const stream = new Blob([raw]).stream().pipeThrough(cs);
      const buf = new Uint8Array(await new Response(stream).arrayBuffer());
      return 'z:' + toBase64Url(buf);
    }
    return 'p:' + toBase64Url(raw);
  }

  async function decodeShareState(hashStr) {
    const m = /ps=([zp]:[A-Za-z0-9_-]+)/.exec(hashStr || '');
    if (!m) return null;
    const token = m[1];
    const kind = token[0];
    const bytes = fromBase64Url(token.slice(2));
    if (kind === 'z' && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([bytes]).stream().pipeThrough(ds);
      const text = await new Response(stream).text();
      return JSON.parse(text);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // Sandboxed JS execution in an ephemeral Blob Worker with 2.5s timeout
  function runJsBundleSandboxed(bundleCode) {
    return new Promise((resolve) => {
      const runnerCode = `
        const __logs = [];
        const __fmt = (v) => {
          if (typeof v === 'string') return v;
          try { return JSON.stringify(v); } catch (_) { return String(v); }
        };
        const __origLog = console.log;
        console.log = (...args) => { __logs.push({ level: 'log', text: args.map(__fmt).join(' ') }); };
        console.warn = (...args) => { __logs.push({ level: 'warn', text: args.map(__fmt).join(' ') }); };
        console.error = (...args) => { __logs.push({ level: 'error', text: args.map(__fmt).join(' ') }); };
        const __t0 = performance.now();
        try {
          const __fn = new Function(${JSON.stringify(bundleCode)});
          __fn();
          const __ms = Math.round((performance.now() - __t0) * 100) / 100;
          self.postMessage({ ok: true, logs: __logs, ms: __ms });
        } catch (err) {
          self.postMessage({ ok: false, logs: __logs, error: String(err && err.message ? err.message : err), ms: Math.round((performance.now() - __t0) * 100) / 100 });
        }
        console.log = __origLog;
      `;
      const blob = new Blob([runnerCode], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      const w = new Worker(url);
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        w.terminate();
        URL.revokeObjectURL(url);
        resolve({ ok: false, logs: [], error: 'Execution timed out after 2.5s', ms: 2500 });
      }, 2500);
      w.onmessage = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        w.terminate();
        URL.revokeObjectURL(url);
        resolve(ev.data);
      };
      w.onerror = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        w.terminate();
        URL.revokeObjectURL(url);
        resolve({ ok: false, logs: [], error: ev.message || 'Runtime error', ms: 0 });
      };
    });
  }

  // Mini WebGPU + CPU JS Parity Preview controller for WGSL fragment shaders
  class MiniShaderPreview {
    constructor(canvasGpu, canvasCpu, statsEl) {
      this.canvasGpu = canvasGpu;
      this.canvasCpu = canvasCpu;
      this.statsEl = statsEl;
      this.mode = 'gpu'; // 'gpu' | 'cpu'
      this.rafId = 0;
      this.startTime = performance.now();
      this.device = null;
      this.ctxGpu = null;
      this.format = null;
      this.pipeline = null;
      this.paramsBuffer = null;
      this.bindGroup = null;
      this.layoutMod = null;
      this.cpuShadeFn = null;
      this.mouse = [0, 0];
      this.accent = [0.22, 0.97, 0.77];
      this.active = false;
      this.gpuAvailable = Boolean(navigator.gpu);
      this.lastWgsl = '';
      this.lastLayoutJs = '';

      const onMove = (e) => {
        const rect = (this.mode === 'gpu' ? this.canvasGpu : this.canvasCpu).getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          this.mouse[0] = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          this.mouse[1] = 1 - ((e.clientY - rect.top) / rect.height) * 2;
        }
      };
      this.canvasGpu.addEventListener('pointermove', onMove, { passive: true });
      this.canvasCpu.addEventListener('pointermove', onMove, { passive: true });
    }

    setAccentRgb(rgbStr) {
      const parts = (rgbStr || '56, 248, 196').split(',').map((n) => Number(n.trim()) / 255);
      if (parts.length === 3 && parts.every(Number.isFinite)) this.accent = parts;
    }

    async ensureGpuDevice() {
      if (this.device) return true;
      if (!navigator.gpu) return false;
      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter) return false;
        this.device = await adapter.requestDevice();
        this.format = navigator.gpu.getPreferredCanvasFormat();
        this.ctxGpu = this.canvasGpu.getContext('webgpu');
        if (!this.ctxGpu) return false;
        this.ctxGpu.configure({ device: this.device, format: this.format, alphaMode: 'opaque' });
        return true;
      } catch (_) {
        return false;
      }
    }

    async mountWgsl(wgsl, layoutJs) {
      this.lastWgsl = wgsl;
      this.lastLayoutJs = layoutJs;
      const blobUrl = URL.createObjectURL(new Blob([layoutJs], { type: 'text/javascript' }));
      try {
        this.layoutMod = await import(/* @vite-ignore */ blobUrl);
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
      const shaderMeta = this.layoutMod.SHADER;
      if (!shaderMeta || shaderMeta.stage !== 'fragment') {
        this.stop();
        return { ok: false, reason: 'not-fragment' };
      }

      const hasGpu = await this.ensureGpuDevice();
      if (!hasGpu) {
        this.gpuAvailable = false;
        if (this.mode === 'gpu') this.mode = 'cpu';
        this.updateCanvasVisibility();
        return { ok: true, gpu: false };
      }

      const mod = this.device.createShaderModule({ code: wgsl });
      const info = await mod.getCompilationInfo();
      const errs = info.messages.filter((m) => m.type === 'error');
      if (errs.length > 0) {
        return { ok: false, reason: errs.map((e) => `Line ${e.lineNum}: ${e.message}`).join('\n') };
      }

      this.pipeline = await this.device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module: mod, entryPoint: shaderMeta.vertexEntryPoint || 'vs_main' },
        fragment: {
          module: mod,
          entryPoint: shaderMeta.fragmentEntryPoint || 'fs_main',
          targets: [{ format: this.format }],
        },
        primitive: { topology: 'triangle-list' },
      });

      const paramsName = shaderMeta.paramsStruct || 'Params';
      const layoutInfo = this.layoutMod.LAYOUT && this.layoutMod.LAYOUT[paramsName];
      const stride = layoutInfo ? Math.max(16, layoutInfo.stride) : 64;
      if (this.paramsBuffer) this.paramsBuffer.destroy();
      this.paramsBuffer = this.device.createBuffer({
        size: stride,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      this.paramsBytes = new Uint8Array(stride);
      this.paramsView = new DataView(this.paramsBytes.buffer);
      this.packFn = this.layoutMod['pack' + paramsName] || this.layoutMod.packParams;
      this.bindGroup = this.device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: this.paramsBuffer } }],
      });
      this.updateCanvasVisibility();
      this.start();
      return { ok: true, gpu: true };
    }

    mountCpuJs(runnableBundle, moduleName) {
      if (!runnableBundle || !moduleName) {
        this.cpuShadeFn = null;
        this.cpuModObj = null;
        return;
      }
      try {
        const modIdent = '$m$' + moduleName.replace(/\./g, '_$$');
        const factory = new Function(runnableBundle + `\nreturn typeof ${modIdent} !== 'undefined' ? ${modIdent} : null;`);
        const modObj = factory();
        this.cpuModObj = modObj;
        if (modObj && (typeof modObj.shadePixel$u === 'function' || typeof modObj.shadePixel === 'function')) {
          this.cpuShadeFn = modObj.shadePixel$u
            ? (p, u, v) => modObj.shadePixel$u(p, { _1: u, _2: v })
            : (p, u, v) => modObj.shadePixel(p)({ _1: u, _2: v });
        } else {
          this.cpuShadeFn = null;
        }
      } catch (_) {
        this.cpuShadeFn = null;
        this.cpuModObj = null;
      }
    }

    setMode(m) {
      this.mode = m === 'cpu' ? 'cpu' : (this.gpuAvailable ? 'gpu' : 'cpu');
      this.updateCanvasVisibility();
      if (this.active) this.start();
    }

    updateCanvasVisibility() {
      this.canvasGpu.style.display = this.mode === 'gpu' ? 'block' : 'none';
      this.canvasCpu.style.display = this.mode === 'cpu' ? 'block' : 'none';
    }

    buildParamsObj(t, aspect) {
      const m = this.cpuModObj || {};
      return {
        time: t,
        aspect,
        mouse: { _1: this.mouse[0], _2: this.mouse[1], x: this.mouse[0], y: this.mouse[1] },
        accent: { _1: this.accent[0], _2: this.accent[1], _3: this.accent[2], x: this.accent[0], y: this.accent[1], z: this.accent[2] },
        pulse: 0.25 + 0.15 * Math.sin(t * 2.0),
        targetIdx: 4.0,
        mode: m.ClassicPrism !== undefined ? m.ClassicPrism : 0,
        palette: m.Crystal !== undefined ? m.Crystal : 0,
      };
    }

    start() {
      this.active = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      let frameCount = 0;
      let accMs = 0;
      let lastReport = performance.now();

      const tick = (now) => {
        if (!this.active) return;
        const t = (now - this.startTime) * 0.001;
        const f0 = performance.now();

        if (this.mode === 'gpu' && this.device && this.pipeline && this.packFn) {
          const rect = this.canvasGpu.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = Math.max(160, Math.round((rect.width || 480) * dpr));
          const h = Math.max(100, Math.round((rect.height || 220) * dpr));
          if (this.canvasGpu.width !== w || this.canvasGpu.height !== h) {
            this.canvasGpu.width = w;
            this.canvasGpu.height = h;
          }
          const params = this.buildParamsObj(t, w / h);
          // For purwgsl packParams, enum fields accept numeric 0 or tagged obj
          params.mode = 0;
          params.palette = 0;
          this.packFn(params, this.paramsView, 0);
          this.device.queue.writeBuffer(this.paramsBuffer, 0, this.paramsBytes);
          const enc = this.device.createCommandEncoder();
          const pass = enc.beginRenderPass({
            colorAttachments: [{
              view: this.ctxGpu.getCurrentTexture().createView(),
              loadOp: 'clear',
              clearValue: { r: 0.031, g: 0.043, b: 0.078, a: 1 },
              storeOp: 'store',
            }],
          });
          pass.setPipeline(this.pipeline);
          pass.setBindGroup(0, this.bindGroup);
          pass.draw(3);
          pass.end();
          this.device.queue.submit([enc.finish()]);
        } else if (this.mode === 'cpu' && this.cpuShadeFn) {
          const w = 160;
          const h = 88;
          if (this.canvasCpu.width !== w || this.canvasCpu.height !== h) {
            this.canvasCpu.width = w;
            this.canvasCpu.height = h;
          }
          const ctx2d = this.canvasCpu.getContext('2d');
          const img = ctx2d.createImageData(w, h);
          const data = img.data;
          const params = this.buildParamsObj(t, w / h);
          for (let py = 0; py < h; py++) {
            const v = (py + 0.5) / h;
            for (let px = 0; px < w; px++) {
              const u = (px + 0.5) / w;
              const col = this.cpuShadeFn(params, u, v);
              const off = (py * w + px) * 4;
              data[off] = Math.max(0, Math.min(255, Math.round((col._1 || 0) * 255)));
              data[off + 1] = Math.max(0, Math.min(255, Math.round((col._2 || 0) * 255)));
              data[off + 2] = Math.max(0, Math.min(255, Math.round((col._3 || 0) * 255)));
              data[off + 3] = 255;
            }
          }
          ctx2d.putImageData(img, 0, 0);
        }

        if (this.mode === 'cpu' && !this.cpuShadeFn) {
          if (this.statsEl) this.statsEl.textContent = 'Compiling CPU JS parity (purjs)...';
          this.rafId = requestAnimationFrame(tick);
          return;
        }
        accMs += performance.now() - f0;
        frameCount++;
        if (now - lastReport > 350 && this.statsEl) {
          const avg = (accMs / Math.max(1, frameCount)).toFixed(2);
          const label = this.mode === 'gpu'
            ? `WebGPU WGSL · ${this.canvasGpu.width}x${this.canvasGpu.height} · ${avg} ms/frame`
            : `CPU JS (purjs) · 160x88 parity · ${avg} ms/frame`;
          this.statsEl.textContent = label;
          frameCount = 0;
          accMs = 0;
          lastReport = now;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }
  }

  const CPU_TARGETS = new Set(['js', 'erlang', 'ruby', 'rust', 'java', 'scheme', 'go', 'python', 'php', 'dotnet']);

  class PlaygroundController {
    constructor(opts) {
      this.onTargetChange = (opts && opts.onTargetChange) || null;
      this.onApplyHeroShader = (opts && opts.onApplyHeroShader) || null;
      this.basePath = (opts && typeof opts.basePath === 'string') ? opts.basePath : '';
      this.standalone = Boolean(opts && opts.standalone);
      this.defaultPreset = (opts && opts.defaultPreset) || 'adts';
      this.defaultTarget = (opts && opts.defaultTarget) ? normalizeTargetId(opts.defaultTarget) : null;

      this.worker = null;
      this.reqSeq = 0;
      this.reqSources = new Map();
      this.debounceTimer = null;
      this.activeTarget = this.defaultTarget || 'js';
      this.activePreset = this.defaultPreset;
      this.wgslSupported = this.activeTarget === 'wgsl';
      this.formatOutput = true;
      this.lastOutputs = {};
      this.lastModuleName = 'Main';
      this.lastJsBundleSource = null;
      this.lastJsBundleCode = null;
      this.lastJsExecSource = null;
      this.lastJsExecResult = null;
      this.hasBooted = false;
      this.hasScheduledPrefetch = false;
      this.hasAutofocused = false;
      this.userTouchedEditor = false;
      this.editorFocused = false;
      this.activeLine = 0;
      this.diagByLine = new Map();
      this.heroSourceCache = null;

      this.els = {
        root: document.getElementById('playground-app'),
        editorWindow: document.querySelector('.pg-editor-window'),
        editor: document.getElementById('pg-editor'),
        highlightPre: document.getElementById('pg-highlight'),
        highlightCode: document.getElementById('pg-highlight-code'),
        gutter: document.getElementById('pg-gutter'),
        loader: document.getElementById('pg-loader'),
        loaderText: document.getElementById('pg-loader-text'),
        exampleSelect: document.getElementById('pg-example-select'),
        presetDesc: document.getElementById('pg-preset-desc'),
        tabs: document.getElementById('code-target-tabs'),
        statusDot: document.getElementById('pg-status-dot'),
        statusText: document.getElementById('pg-status-text'),
        timingBadge: document.getElementById('pg-timing-badge'),
        typesBar: document.getElementById('pg-types-bar'),
        diagBox: document.getElementById('pg-diagnostics'),
        outputsWrap: document.getElementById('pg-outputs'),
        shareBtn: document.getElementById('pg-share-btn'),
        resetBtn: document.getElementById('pg-reset-btn'),
        runJsBtn: document.getElementById('pg-run-js-btn'),
        jsRunnerWrap: document.getElementById('pg-js-runner'),
        jsRunnerDot: document.getElementById('pg-runner-dot'),
        jsRunnerTitle: document.getElementById('pg-runner-title-text'),
        jsConsole: document.getElementById('pg-js-console'),
        jsRunTime: document.getElementById('pg-js-runtime'),
        gpuPreviewWrap: document.getElementById('pg-gpu-preview'),
        gpuCanvas: document.getElementById('pg-gpu-canvas'),
        cpuCanvas: document.getElementById('pg-cpu-canvas'),
        gpuStats: document.getElementById('pg-gpu-stats'),
        gpuModeBtns: document.querySelectorAll('[data-gpu-mode]'),
        applyHeroBtn: document.getElementById('pg-apply-hero-btn'),
      };

      if (!this.els.root || !this.els.editor) return;

      this.shaderPreview = new MiniShaderPreview(
        this.els.gpuCanvas,
        this.els.cpuCanvas,
        this.els.gpuStats
      );

      this.bindEvents();
      this.renderPresets();
      this.renderTargetTabs();
      this.initFromHashOrDefault();
      if (!this.standalone) {
        this.observeForLazyBoot();
        this.scheduleIdlePreload();
      }
    }

    scheduleIdlePreload() {
      const kick = () => {
        if (this.hasBooted) return;
        this.bootAndCompile();
      };
      const afterLoad = () => {
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(() => setTimeout(kick, 250), { timeout: 900 });
        } else {
          setTimeout(kick, 400);
        }
      };
      if (document.readyState === 'complete') {
        afterLoad();
      } else {
        window.addEventListener('load', afterLoad, { once: true });
      }
    }

    schedulePrefetchAll() {
      if (this.hasScheduledPrefetch) return;
      this.hasScheduledPrefetch = true;
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn && (conn.saveData || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g')) {
        return;
      }
      const order = ['js', 'erlang', 'ruby', 'rust', 'java', 'go', 'dotnet', 'python', 'php', 'scheme', 'wgsl'].filter(
        (t) => t !== this.activeTarget
      );
      const run = () => {
        const w = this.ensureWorker();
        w.postMessage({ type: 'prefetch', targets: order });
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(run, { timeout: 1500 });
      } else {
        setTimeout(run, 500);
      }
    }

    ensureWorker() {
      if (this.worker) return this.worker;
      const workerUrl = new URL(this.basePath + 'js/playground-worker.js', document.baseURI);
      if (ASSET_VERSION) workerUrl.searchParams.set('v', ASSET_VERSION);
      this.worker = new Worker(workerUrl, { type: 'module' });
      this.worker.addEventListener('message', (ev) => this.handleWorkerMessage(ev.data));
      this.worker.addEventListener('error', (ev) => {
        this.setStatus('error', 'Compiler worker error: ' + (ev.message || 'unknown'));
      });
      return this.worker;
    }

    observeForLazyBoot() {
      if (typeof IntersectionObserver === 'undefined') {
        this.bootAndCompile();
        return;
      }
      if (!this.hasBooted) {
        const bootIo = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              bootIo.disconnect();
              this.bootAndCompile();
            }
          },
          { rootMargin: '320px 0px' }
        );
        bootIo.observe(this.els.root);
      }

      // Smart viewport autofocus whenever the editable Main.purs window enters view (desktop only)
      let editorWasInView = false;
      const focusTarget = this.els.editorWindow || this.els.root;
      const focusIo = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          const inView = Boolean(entry && entry.isIntersecting && entry.intersectionRatio >= 0.45);
          if (inView && !editorWasInView) {
            editorWasInView = true;
            this.focusEditor(false);
          } else if (!inView && entry && entry.intersectionRatio < 0.08) {
            editorWasInView = false;
          }
        },
        { threshold: [0.05, 0.45, 0.7] }
      );
      focusIo.observe(focusTarget);
    }

    findInvitingCaretPos(code) {
      const lines = (code || '').split('\n');
      let offset = 0;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim().length > 0) {
          return offset + lines[i].length;
        }
        offset += lines[i].length + 1;
      }
      return 0;
    }

    updateActiveLine() {
      // Keep native blinking caret clean without adding a left-edge line box
    }

    focusEditor(force) {
      if (!this.els.editor) return;
      if (!force && window.innerWidth < 760) return;
      const active = document.activeElement;
      if (!force && active) {
        const tag = active.tagName;
        // Never steal focus from a form input/select or another control inside the playground
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (this.els.root && this.els.root.contains(active) && active !== this.els.editor) return;
      }
      this.hasAutofocused = true;
      try {
        const prevScrollTop = this.els.editor.scrollTop;
        this.els.editor.focus({ preventScroll: true });
        if (!this.userTouchedEditor) {
          const pos = this.findInvitingCaretPos(this.els.editor.value);
          this.els.editor.setSelectionRange(pos, pos);
          this.els.editor.scrollTop = prevScrollTop;
        }
        this.editorFocused = true;
        this.updateActiveLine();
      } catch (_) {}
      if (this.els.editorWindow) {
        this.els.editorWindow.classList.remove('is-focus-pulse');
        void this.els.editorWindow.offsetWidth;
        this.els.editorWindow.classList.add('is-focus-pulse');
      }
    }

    setLoading(isLoading, label) {
      if (this.els.loader) {
        this.els.loader.hidden = !isLoading;
      }
      if (label && this.els.loaderText) {
        this.els.loaderText.textContent = label;
      }
      if (this.els.outputsWrap) {
        this.els.outputsWrap.classList.toggle('is-compiling', Boolean(isLoading));
      }
    }

    updateHighlight() {
      if (!this.els.highlightCode) return;
      this.els.highlightCode.innerHTML = highlightPureScript(this.els.editor.value, this.diagByLine, 0);
      this.syncEditorScroll();
    }

    syncEditorScroll() {
      if (this.els.gutter) this.els.gutter.scrollTop = this.els.editor.scrollTop;
      if (this.els.highlightPre) {
        this.els.highlightPre.scrollTop = this.els.editor.scrollTop;
        this.els.highlightPre.scrollLeft = this.els.editor.scrollLeft;
      }
    }

    bootAndCompile() {
      if (this.hasBooted) return;
      this.hasBooted = true;
      this.ensureWorker();
      this.compileNow();
    }

    scrollToPlayground() {
      if (this.standalone) {
        this.focusEditor(false);
        return;
      }
      const sec = document.getElementById('playground');
      if (!sec) return;
      const doScroll = () => {
        sec.scrollIntoView({ behavior: 'auto', block: 'start' });
      };
      requestAnimationFrame(() => {
        doScroll();
        this.focusEditor(true);
      });
      setTimeout(() => {
        if (Math.abs(sec.getBoundingClientRect().top) > 120) doScroll();
        this.focusEditor(true);
      }, 280);
    }

    async applyShareHash(hashStr, shouldScroll) {
      try {
        const shared = await decodeShareState(hashStr);
        if (shared && typeof shared.code === 'string') {
          this.activePreset = '';
          this.els.editor.value = shared.code;
          if (shared.target && TARGETS_META[shared.target]) {
            this.activeTarget = shared.target;
            if (this.onTargetChange) this.onTargetChange(this.activeTarget, true);
          }
          this.diagByLine.clear();
          this.syncControls();
          this.updateGutter();
          this.updateHighlight();
          if (this.hasBooted) {
            this.compileNow();
          } else {
            this.bootAndCompile();
          }
          if (shouldScroll) this.scrollToPlayground();
          return true;
        }
      } catch (_) {
        // Ignore malformed share hash
      }
      return false;
    }

    async initFromHashOrDefault() {
      // Support official try.purescript.org ?gist=<id> and ?github=/<owner>/<repo>/<ref>/<file>.purs links,
      // plus ?target=<backend> and ?preset=<id> deep-links.
      const qs = new URLSearchParams(window.location.search);
      const reqTarget = normalizeTargetId(qs.get('target') || qs.get('backend') || '');
      const reqPresetRaw = qs.get('preset') || '';
      const reqPreset = PRESETS.some((p) => p.id === reqPresetRaw) ? reqPresetRaw : '';
      const gistId = qs.get('gist');
      const ghPath = qs.get('github');
      if (gistId && /^[a-fA-F0-9]+$/.test(gistId)) {
        try {
          const r = await fetch(`https://api.github.com/gists/${gistId}`);
          if (r.ok) {
            const g = await r.json();
            const file = (g.files && (g.files['Main.purs'] || Object.values(g.files).find((f) => f.filename.endsWith('.purs'))));
            if (file && file.content) {
              this.activePreset = '';
              this.els.editor.value = file.content;
              if (reqTarget) {
                this.activeTarget = reqTarget;
                if (this.onTargetChange) this.onTargetChange(this.activeTarget, false);
              }
              this.syncControls();
              this.updateGutter();
              this.updateHighlight();
              this.bootAndCompile();
              this.scrollToPlayground();
              return;
            }
          }
        } catch (_) {}
      } else if (ghPath && /^\/?[\w.-]+\/[\w.-]+\/[\w./-]+\.purs$/.test(ghPath)) {
        try {
          const clean = ghPath.replace(/^\/+/, '');
          const r = await fetch(`https://raw.githubusercontent.com/${clean}`);
          if (r.ok) {
            this.activePreset = '';
            this.els.editor.value = await r.text();
            if (reqTarget) {
              this.activeTarget = reqTarget;
              if (this.onTargetChange) this.onTargetChange(this.activeTarget, false);
            }
            this.syncControls();
            this.updateGutter();
            this.updateHighlight();
            this.bootAndCompile();
            this.scrollToPlayground();
            return;
          }
        } catch (_) {}
      }

      if (await this.applyShareHash(window.location.hash, true)) {
        if (reqTarget && !/ps=/.test(window.location.hash || '')) {
          this.setTarget(reqTarget, false);
        }
        return;
      }

      if (!this.standalone && !reqTarget && !reqPreset) {
        if (/^#playground(?:&|$)/.test(window.location.hash || '')) {
          this.scrollToPlayground();
        }
        this.loadPreset('adts', false);
        return;
      }

      const targetToUse = reqTarget || this.defaultTarget || undefined;
      const presetToUse = reqPreset || (targetToUse === 'wgsl' ? 'gpu' : this.defaultPreset);
      if (/^#playground(?:&|$)/.test(window.location.hash || '')) {
        this.scrollToPlayground();
      }
      await this.loadPreset(presetToUse, this.standalone || Boolean(reqTarget || reqPreset), targetToUse);
      if (this.standalone) {
        this.bootAndCompile();
      }
    }

    bindEvents() {
      window.addEventListener('hashchange', () => {
        if (/ps=/.test(window.location.hash || '')) {
          this.applyShareHash(window.location.hash, true);
        } else if (/^#playground(?:&|$)/.test(window.location.hash || '')) {
          this.scrollToPlayground();
        }
      });

      this.els.editor.addEventListener('input', () => {
        this.userTouchedEditor = true;
        this.diagByLine.clear();
        this.updateGutter();
        this.activeLine = this.els.editor.value.slice(0, this.els.editor.selectionStart || 0).split('\n').length;
        this.updateHighlight();
        this.setLoading(true, 'Recompiling on edit...');
        this.scheduleCompile(340);
      });

      this.els.editor.addEventListener('focus', () => {
        this.editorFocused = true;
        this.updateActiveLine();
      });

      this.els.editor.addEventListener('blur', () => {
        this.editorFocused = false;
        this.updateActiveLine();
      });

      this.els.editor.addEventListener('mouseup', () => {
        this.userTouchedEditor = true;
        this.updateActiveLine();
      });

      this.els.editor.addEventListener('keyup', () => {
        this.userTouchedEditor = true;
        this.updateActiveLine();
      });

      this.els.editor.addEventListener('scroll', () => {
        this.syncEditorScroll();
      });

      this.els.editor.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const el = this.els.editor;
          const start = el.selectionStart;
          const end = el.selectionEnd;
          el.value = el.value.slice(0, start) + '  ' + el.value.slice(end);
          el.selectionStart = el.selectionEnd = start + 2;
          this.updateGutter();
          this.updateHighlight();
          this.setLoading(true, 'Recompiling on edit...');
          this.scheduleCompile(340);
        }
      });

      if (this.els.exampleSelect) {
        this.els.exampleSelect.addEventListener('change', () => {
          const val = this.els.exampleSelect.value;
          if (val) this.loadPreset(val, true);
        });
      }

      if (this.els.shareBtn) {
        this.els.shareBtn.addEventListener('click', async () => {
          try {
            const encoded = await encodeShareState({
              code: this.els.editor.value,
              target: this.activeTarget,
            });
            const relUrl = this.standalone
              ? '?target=' + encodeURIComponent(this.activeTarget) + '#ps=' + encoded
              : '#playground&ps=' + encoded;
            const url = window.location.origin + window.location.pathname + relUrl;
            window.history.replaceState(null, '', relUrl);
            await navigator.clipboard.writeText(url);
            const orig = this.els.shareBtn.textContent;
            this.els.shareBtn.textContent = 'Link Copied!';
            this.els.shareBtn.classList.add('is-copied');
            setTimeout(() => {
              this.els.shareBtn.textContent = orig;
              this.els.shareBtn.classList.remove('is-copied');
            }, 1800);
          } catch (_) {
            // Fallback silently
          }
        });
      }

      if (this.els.resetBtn) {
        this.els.resetBtn.addEventListener('click', () => {
          const fallbackPreset = this.activeTarget === 'wgsl' ? 'gpu' : this.defaultPreset;
          this.loadPreset(this.activePreset || fallbackPreset, true, this.activeTarget);
        });
      }

      if (this.els.runJsBtn) {
        this.els.runJsBtn.addEventListener('click', () => {
          const curSource = this.els.editor.value;
          if (this.lastJsBundleSource === curSource && this.lastJsBundleCode) {
            this.executeJsBundle(this.lastJsBundleCode, curSource, true);
          } else {
            this.compileNow(this.activeTarget === 'js' ? ['js'] : [this.activeTarget, 'js']);
          }
        });
      }

      this.els.gpuModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.gpuMode;
          this.els.gpuModeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
          this.shaderPreview.setMode(mode);
          if (mode === 'cpu') {
            const jsOut = this.lastOutputs.js;
            if (jsOut && jsOut.ok && jsOut.runnableBundle && jsOut.moduleName === this.lastModuleName) {
              this.shaderPreview.mountCpuJs(jsOut.runnableBundle, this.lastModuleName);
            } else {
              this.shaderPreview.cpuShadeFn = null;
              this.compileNow(['wgsl', 'js']);
            }
          }
        });
      });

      if (this.els.applyHeroBtn) {
        this.els.applyHeroBtn.addEventListener('click', async () => {
          const wgslOut = this.lastOutputs.wgsl;
          if (!wgslOut || !wgslOut.ok || !this.onApplyHeroShader) return;
          const res = await this.onApplyHeroShader(wgslOut.code, wgslOut.runnableBundle);
          const orig = this.els.applyHeroBtn.textContent;
          if (res && res.ok) {
            this.els.applyHeroBtn.textContent = 'Applied to Hero!';
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            this.els.applyHeroBtn.textContent = 'Needs Params + shadePixel';
          }
          setTimeout(() => {
            this.els.applyHeroBtn.textContent = orig;
          }, 2200);
        });
      }
    }

    renderPresets() {
      const sel = this.els.exampleSelect;
      if (!sel) return;
      sel.innerHTML = '';

      const addGroup = (label, items) => {
        const og = document.createElement('optgroup');
        og.label = label;
        items.forEach((p) => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = p.label;
          og.appendChild(opt);
        });
        sel.appendChild(og);
      };

      addGroup('Multi-Target, Desktop & GPU', PRESETS.filter((p) => p.group === 'act2'));
      addGroup('Classic Try PureScript Examples', PRESETS.filter((p) => p.group === 'official'));
      sel.value = this.activePreset || 'adts';
    }

    renderTargetTabs() {
      if (!this.els.tabs) return;
      this.els.tabs.innerHTML = '';
      Object.values(TARGETS_META).forEach((t) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.role = 'tab';
        btn.dataset.target = t.id;
        btn.className = 'code-tab' + (t.id === this.activeTarget ? ' is-active' : '');
        btn.style.setProperty('--tab-color', t.color);
        btn.innerHTML = `<span class="gem-dot" aria-hidden="true"></span><span class="tab-name">${t.name}</span><span class="tab-meta"><span class="tab-origin is-${t.origin}">${t.originLabel}</span><span class="tab-compiler">${t.compiler === 'purescript-backend-erl' ? 'backend-erl' : t.compiler}</span></span>`;
        btn.addEventListener('click', (ev) => {
          this.setTarget(t.id, true);
          // On pointer click, return blinking caret to the editor so it stays invitingly editable
          if (ev.detail > 0 && window.innerWidth >= 760) {
            this.focusEditor(true);
          }
        });
        this.els.tabs.appendChild(btn);
      });
    }

    async loadPreset(presetId, triggerCompile, overrideTarget) {
      const preset = PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      this.activePreset = preset.id;
      if (this.els.presetDesc) this.els.presetDesc.textContent = preset.desc;

      if (preset.fetchUrl) {
        if (!this.heroSourceCache) {
          this.setStatus('loading', 'Fetching hero/PrismHero.purs...');
          try {
            const fetchUrl = this.basePath
              ? new URL(this.basePath + preset.fetchUrl, document.baseURI).href
              : preset.fetchUrl;
            const r = await fetch(fetchUrl);
            this.heroSourceCache = await r.text();
          } catch (e) {
            this.heroSourceCache = '-- Failed to load ' + preset.fetchUrl + ': ' + e.message;
          }
        }
        this.els.editor.value = this.heroSourceCache;
      } else {
        this.els.editor.value = preset.code;
      }

      let nextTarget;
      if (overrideTarget && TARGETS_META[overrideTarget]) {
        nextTarget = overrideTarget;
      } else if (this.standalone && preset.defaultTarget !== 'wgsl' && this.activeTarget && this.activeTarget !== 'wgsl') {
        nextTarget = this.activeTarget;
      } else {
        nextTarget = preset.defaultTarget;
      }
      this.wgslSupported = preset.defaultTarget === 'wgsl' || nextTarget === 'wgsl';
      if (nextTarget) {
        this.activeTarget = nextTarget;
        if (this.onTargetChange) this.onTargetChange(this.activeTarget, Boolean(triggerCompile));
      }

      this.userTouchedEditor = false;
      this.diagByLine.clear();
      this.syncControls();
      this.updateGutter();
      this.updateHighlight();
      if (triggerCompile) {
        if (!this.hasBooted) {
          this.bootAndCompile();
        } else {
          this.compileNow();
        }
      }
    }

    setTarget(targetId, notifyParent) {
      if (!TARGETS_META[targetId]) return;
      if (targetId === 'wgsl' && !this.wgslSupported && !this.userTouchedEditor) {
        this.loadPreset('gpu', true, 'wgsl');
        return;
      }
      this.activeTarget = targetId;
      if (targetId === 'wgsl') this.wgslSupported = true;
      this.syncControls();
      if (notifyParent && this.onTargetChange) {
        this.onTargetChange(targetId, true);
      }
      if (this.hasBooted) {
        this.compileNow();
      }
    }

    syncControls() {
      const meta = TARGETS_META[this.activeTarget];
      const pgSection = document.getElementById('playground');
      if (meta && pgSection) {
        pgSection.style.setProperty('--accent', meta.color);
        pgSection.style.setProperty('--accent-rgb', meta.rgb);
      }
      if (this.els.exampleSelect && this.activePreset) {
        this.els.exampleSelect.value = this.activePreset;
      }
      const showWgsl = this.wgslSupported || this.activeTarget === 'wgsl';
      document.querySelectorAll('#code-target-tabs .code-tab').forEach((b) => {
        const isWgsl = b.dataset.target === 'wgsl';
        b.hidden = isWgsl && !showWgsl;
        const active = b.dataset.target === this.activeTarget;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    updateGutter() {
      if (!this.els.gutter) return;
      const lines = this.els.editor.value.split('\n').length;
      let html = '';
      for (let i = 1; i <= lines; i++) html += i + '\n';
      this.els.gutter.textContent = html;
    }

    setStatus(kind, text) {
      if (this.els.statusDot) this.els.statusDot.dataset.state = kind;
      if (this.els.statusText) this.els.statusText.textContent = text;
    }

    getRequestedTargets() {
      const src = this.els.editor.value;
      if (this.activeTarget === 'wgsl' && this.shaderPreview.mode === 'cpu') {
        return ['wgsl', 'js'];
      }
      if (CPU_TARGETS.has(this.activeTarget) && this.activeTarget !== 'js') {
        if (this.lastJsBundleSource !== src || !this.lastJsBundleCode) {
          return [this.activeTarget, 'js'];
        }
      }
      return [this.activeTarget];
    }

    scheduleCompile(delayMs) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => {
        this.bootAndCompile();
        this.compileNow();
      }, delayMs);
    }

    compileNow(explicitTargets) {
      const worker = this.ensureWorker();
      const targets = explicitTargets || this.getRequestedTargets();
      const reqId = ++this.reqSeq;
      const source = this.els.editor.value;
      this.reqSources.set(reqId, source);
      if (this.reqSources.size > 12) {
        const oldest = this.reqSources.keys().next().value;
        this.reqSources.delete(oldest);
      }
      const primaryMeta = TARGETS_META[this.activeTarget];
      const msg = 'Compiling in browser (' + (primaryMeta ? primaryMeta.compiler : this.activeTarget) + ')...';
      this.setStatus('loading', msg);
      this.setLoading(true, msg);
      worker.postMessage({
        type: 'compile',
        reqId,
        source,
        targets,
      });
    }

    async handleWorkerMessage(msg) {
      if (!msg) return;
      if (msg.type === 'prefetched') return;
      if (msg.type === 'status') {
        this.setStatus('loading', msg.message);
        this.setLoading(true, msg.message);
        return;
      }
      if (msg.type !== 'result') return;
      const reqSource = this.reqSources.get(msg.reqId);
      this.reqSources.delete(msg.reqId);
      if (msg.reqId !== this.reqSeq) return; // Ignore stale responses

      this.setLoading(false);
      this.renderDiagnostics(msg.diagnostics || []);
      this.renderTypes(msg.types || []);

      if (!msg.ok) {
        this.setStatus('error', `Type/parse error (${msg.muMs} ms in mu · 0 server calls)`);
        if (this.els.timingBadge) {
          this.els.timingBadge.textContent = `mu ${msg.muMs} ms · local Web Worker`;
        }
        return;
      }

      if (typeof msg.wgslSupported === 'boolean') {
        this.wgslSupported = msg.wgslSupported;
        this.syncControls();
      }

      this.lastModuleName = msg.moduleName || 'Main';
      Object.entries(msg.outputs || {}).forEach(([k, v]) => {
        this.lastOutputs[k] = Object.assign({ moduleName: this.lastModuleName }, v);
      });

      const jsRes = msg.outputs && msg.outputs.js;
      if (jsRes && jsRes.ok && jsRes.runnableBundle && typeof reqSource === 'string') {
        this.lastJsBundleSource = reqSource;
        this.lastJsBundleCode = jsRes.runnableBundle;
      }

      const shownTargets = [this.activeTarget];
      this.renderOutputPanels(shownTargets, msg.outputs || {});

      const meta = TARGETS_META[this.activeTarget];
      const primaryOut = (msg.outputs && msg.outputs[this.activeTarget]) || {};
      const muTxt = msg.muCached ? 'mu cached (0 ms)' : `mu ${msg.muMs} ms`;
      const beTxt = primaryOut.ms != null ? `${meta.compiler} ${primaryOut.ms} ms` : '';
      if (this.els.timingBadge) {
        this.els.timingBadge.textContent = `${muTxt} · ${beTxt} · 0 server calls`;
      }
      this.setStatus(
        primaryOut.ok ? 'ok' : 'error',
        primaryOut.ok
          ? `Compiled ${msg.moduleName} locally (${msg.moduleCount} stdlib modules loaded)`
          : `${meta.compiler}: ${primaryOut.error || 'compile error'}`
      );

      // Live Program Output on ALL 10 CPU targets (JS executes directly; Rust/Go/Java/.NET/Erlang/Ruby/Python/PHP/Scheme
      // preview the exact verified PureScript semantics locally while displaying real generated native code)
      const hasMain = (msg.types || []).some((t) => t.name === 'main');
      const hasJsForSource = typeof reqSource === 'string' && this.lastJsBundleSource === reqSource && Boolean(this.lastJsBundleCode);
      const showProgramOutput = CPU_TARGETS.has(this.activeTarget) && primaryOut.ok && hasMain && hasJsForSource;

      if (this.els.jsRunnerWrap) {
        this.els.jsRunnerWrap.hidden = !showProgramOutput;
      }
      if (showProgramOutput) {
        if (this.els.jsRunnerDot) {
          this.els.jsRunnerDot.style.background = meta.color;
          this.els.jsRunnerDot.style.boxShadow = `0 0 8px rgba(${meta.rgb}, 0.8)`;
        }
        if (this.els.jsRunnerTitle) {
          this.els.jsRunnerTitle.textContent =
            this.activeTarget === 'js'
              ? 'Live Output (executed via purjs in sandboxed Worker)'
              : `Program Output (PureScript semantic preview · ${primaryOut.filename || meta.name} compiles natively)`;
        }
        this.executeJsBundle(this.lastJsBundleCode, reqSource, false);
      }

      // Gently warm up remaining compiler chunks in background once initial compile succeeds
      if (primaryOut.ok) {
        this.schedulePrefetchAll();
      }

      // Live WebGPU / CPU JS Shader Preview when WGSL output is a fragment shader
      const wgslOut = msg.outputs && msg.outputs.wgsl;
      const isLiveFragment =
        this.activeTarget === 'wgsl' &&
        wgslOut &&
        wgslOut.ok &&
        wgslOut.code.includes('@fragment') &&
        wgslOut.runnableBundle;

      if (this.els.gpuPreviewWrap) {
        this.els.gpuPreviewWrap.hidden = !isLiveFragment;
      }
      if (isLiveFragment) {
        const jsOut = (msg.outputs && msg.outputs.js) || (this.lastOutputs.js && this.lastOutputs.js.moduleName === this.lastModuleName ? this.lastOutputs.js : null);
        if (jsOut && jsOut.ok && jsOut.runnableBundle) {
          this.shaderPreview.mountCpuJs(jsOut.runnableBundle, this.lastModuleName);
        } else {
          this.shaderPreview.cpuShadeFn = null;
        }
        this.shaderPreview.setAccentRgb(TARGETS_META.wgsl.rgb);
        const mountRes = await this.shaderPreview.mountWgsl(wgslOut.code, wgslOut.runnableBundle);
        if (this.els.applyHeroBtn) {
          this.els.applyHeroBtn.hidden = !Boolean(this.onApplyHeroShader);
        }
        if (mountRes && !mountRes.ok && mountRes.reason && mountRes.reason !== 'not-fragment') {
          this.setStatus('error', 'WebGPU shader error: ' + mountRes.reason);
        }
      } else {
        this.shaderPreview.stop();
      }
    }

    sanitizeTryPsHtml(rawHtml) {
      const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
      const allowed = new Set(['H1', 'H2', 'H3', 'P', 'UL', 'LI', 'CODE', 'DIV', 'A', 'STRONG', 'EM', 'SPAN']);
      const walk = (node) => {
        if (node.nodeType === 3) return document.createTextNode(node.nodeValue || '');
        if (node.nodeType !== 1 || !allowed.has(node.tagName)) {
          const frag = document.createDocumentFragment();
          node.childNodes.forEach((c) => frag.appendChild(walk(c)));
          return frag;
        }
        const el = document.createElement(node.tagName.toLowerCase());
        if (node.tagName === 'DIV' && node.classList.contains('tryps-indent')) {
          el.className = 'tryps-indent';
        }
        if (node.tagName === 'A') {
          const href = node.getAttribute('href') || '';
          const m = /trypurescript\/master\/client\/examples\/([A-Za-z]+\.purs)$/.exec(href);
          if (m) {
            const matchPreset = PRESETS.find((p) => p.officialFile === m[1]);
            el.href = '#playground';
            el.addEventListener('click', (ev) => {
              ev.preventDefault();
              if (matchPreset) this.loadPreset(matchPreset.id, true);
            });
          } else if (/^https?:\/\//i.test(href)) {
            el.href = href;
            el.target = '_blank';
            el.rel = 'noopener noreferrer';
          }
        }
        node.childNodes.forEach((c) => el.appendChild(walk(c)));
        return el;
      };
      const wrap = document.createElement('div');
      wrap.className = 'pg-tryps-html';
      doc.body.childNodes.forEach((c) => wrap.appendChild(walk(c)));
      return wrap;
    }

    renderExecResult(res) {
      if (!this.els.jsConsole || !res) return;
      if (this.els.jsRunTime) {
        this.els.jsRunTime.textContent = `${res.ms} ms`;
      }
      this.els.jsConsole.innerHTML = '';
      const logs = res.logs || [];
      if (logs.length === 0 && res.ok) {
        this.els.jsConsole.innerHTML = '<span class="pg-console-muted">(Executed cleanly, no console output)</span>';
        return;
      }
      logs.forEach((l) => {
        if (typeof l.text === 'string' && l.text.startsWith('__TRYPS_HTML__:')) {
          const rawHtml = l.text.slice('__TRYPS_HTML__:'.length);
          this.els.jsConsole.appendChild(this.sanitizeTryPsHtml(rawHtml));
        } else {
          const row = document.createElement('div');
          row.className = 'pg-log-line is-' + (l.level || 'log');
          row.innerHTML = `<span class="pg-log-arrow">&rsaquo;</span> ${escapeHtml(l.text)}`;
          this.els.jsConsole.appendChild(row);
        }
      });
      if (!res.ok) {
        const errRow = document.createElement('div');
        errRow.className = 'pg-log-err';
        errRow.textContent = res.error || 'Runtime error';
        this.els.jsConsole.appendChild(errRow);
      }
    }

    async executeJsBundle(bundleCode, sourceKey, forceRerun) {
      if (!this.els.jsConsole) return;
      if (!forceRerun && sourceKey && this.lastJsExecSource === sourceKey && this.lastJsExecResult) {
        this.renderExecResult(this.lastJsExecResult);
        return;
      }
      this.els.jsConsole.innerHTML = '<span class="pg-console-muted">Running in sandboxed Worker...</span>';
      const res = await runJsBundleSandboxed(bundleCode);
      if (sourceKey) {
        this.lastJsExecSource = sourceKey;
        this.lastJsExecResult = res;
      }
      this.renderExecResult(res);
    }

    renderDiagnostics(diags) {
      this.diagByLine.clear();
      if (Array.isArray(diags)) {
        diags.forEach((d) => {
          if (d.line) {
            const prev = this.diagByLine.get(d.line);
            if (prev !== 'error') this.diagByLine.set(d.line, d.severity || 'error');
          }
        });
      }
      this.updateHighlight();
      if (!this.els.diagBox) return;
      if (!diags || diags.length === 0) {
        this.els.diagBox.hidden = true;
        this.els.diagBox.innerHTML = '';
        return;
      }
      this.els.diagBox.hidden = false;
      this.els.diagBox.innerHTML = diags
        .map((d) => {
          const loc = d.line ? `L${d.line}:${d.column}` : '';
          return `<div class="pg-diag is-${d.severity}">
            <span class="pg-diag-code">${escapeHtml(d.code || d.severity)}</span>
            ${loc ? `<span class="pg-diag-loc">${escapeHtml(loc)}</span>` : ''}
            <span class="pg-diag-msg">${escapeHtml(d.message)}</span>
          </div>`;
        })
        .join('');
    }

    renderTypes(types) {
      if (!this.els.typesBar) return;
      if (!types || types.length === 0) {
        this.els.typesBar.hidden = true;
        return;
      }
      this.els.typesBar.hidden = false;
      this.els.typesBar.innerHTML =
        '<span class="pg-types-label">Inferred types (mu):</span>' +
        types
          .slice(0, 8)
          .map((t) => `<code class="pg-type-chip"><span class="pg-type-name">${escapeHtml(t.name)}</span> :: ${escapeHtml(t.signature)}</code>`)
          .join('');
    }

    renderOutputPanels(targets, outputs) {
      if (!this.els.outputsWrap) return;
      this.els.outputsWrap.className = 'pg-outputs is-single';
      this.els.outputsWrap.innerHTML = '';

      targets.forEach((tid) => {
        const meta = TARGETS_META[tid];
        const out = outputs[tid] || { ok: false, error: 'Loading...', code: '', filename: '' };
        const panel = document.createElement('div');
        panel.className = 'code-window is-target pg-out-panel';
        panel.style.setProperty('--panel-color', meta.color);
        panel.style.setProperty('--panel-rgb', meta.rgb);

        const displayedCode = out.ok
          ? (this.formatOutput ? formatTargetCode(out.code, meta.lang) : out.code)
          : '';
        const bodyHtml = out.ok
          ? highlightCode(displayedCode, meta.lang)
          : `<span class="pg-out-error">${escapeHtml(out.error || 'Target does not support this module (e.g., pure GPU WGSL excludes Effect/String).')}</span>`;

        const msLabel = out.ms != null ? `${out.ms} ms` : '';
        panel.innerHTML = `
          <div class="code-window-bar">
            <span class="code-filename">
              <span class="gem-dot" style="--pill-color:${meta.color}" aria-hidden="true"></span>
              <span>${escapeHtml(out.filename || meta.name)}</span>
            </span>
            <div class="pg-bar-right">
              ${msLabel ? `<span class="pg-ms-pill">${escapeHtml(msLabel)}</span>` : ''}
              <span class="target-badge is-${meta.badgeKind}">${escapeHtml(meta.badge)}</span>
              ${out.ok ? `<label class="pg-format-toggle" title="Format and clean generated code (uncheck for raw compiler output)"><input type="checkbox" class="pg-format-cb" ${this.formatOutput ? 'checked' : ''} /><span>Format</span></label>` : ''}
              ${out.ok ? `<button type="button" class="copy-btn pg-copy-out">Copy</button>` : ''}
            </div>
          </div>
          <pre class="pg-code-pre"><code>${bodyHtml}</code></pre>
          <div class="code-window-foot">${escapeHtml(meta.note)}</div>
        `;

        const formatCb = panel.querySelector('.pg-format-cb');
        if (formatCb) {
          formatCb.addEventListener('change', () => {
            this.formatOutput = Boolean(formatCb.checked);
            this.renderOutputPanels(targets, this.lastOutputs);
          });
        }

        const copyBtn = panel.querySelector('.pg-copy-out');
        if (copyBtn) {
          copyBtn.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(displayedCode);
              copyBtn.textContent = 'Copied';
              copyBtn.classList.add('is-copied');
              setTimeout(() => {
                copyBtn.textContent = 'Copy';
                copyBtn.classList.remove('is-copied');
              }, 1500);
            } catch (_) {}
          });
        }

        this.els.outputsWrap.appendChild(panel);
      });
    }
  }

  window.PureScriptPlayground = {
    TARGETS_META,
    normalizeTargetId,
    init: (opts) => new PlaygroundController(opts),
  };
})();
