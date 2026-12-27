module PrismHero
  ( SpectrumMode(..)
  , Params
  , Hit
  , class Sdf
  , evalSdf
  , smoothUnionSdf
  , intersectSdf
  , OctaCrystal(..)
  , ChevronPrism(..)
  , OrbitalRing(..)
  , shadePixel
  ) where

import Prelude

import Data.Int as Int
import Data.Maybe (Maybe(..))
import Purwgsl.Math as Math
import Purwgsl.Vec
  ( Vec2(..)
  , Vec3(..)
  , Vec4
  , abs3
  , add3
  , clamp3
  , cross3
  , dot2
  , dot3
  , length2
  , length3
  , max3
  , mix3
  , mul3
  , neg3
  , normalize3
  , pow3
  , reflect3
  , scale3
  , sub3
  , vec2
  , vec2X
  , vec2Y
  , vec3
  , vec3X
  , vec3Y
  , vec3Z
  , vec4
  )

-- | Polymorphic 3D Signed Distance Field typeclass.
-- | Monomorphized at compile time by PBO so zero dictionary overhead remains in WGSL.
class Sdf a where
  evalSdf :: a -> Vec3 -> Number

-- | Sovereign 16-facet octahedral crystal (center, radius, micro-bevel).
data OctaCrystal = OctaCrystal Vec3 Number Number

-- | PureScript iconic crystalline chevron bracket (center, vec3 armLen thick depth, dirSign).
data ChevronPrism = ChevronPrism Vec3 Vec3 Number

-- | Precision tilted optical orbital refraction ring (center, majorRadius, tubeRadius).
data OrbitalRing = OrbitalRing Vec3 Number Number

-- | Selectable optical prism aesthetic compiled to a compacted bare `u32` enum in WGSL.
data SpectrumMode
  = ClassicPrism
  | DispersionWave
  | LatticeForge

-- | Uniform parameters passed from JS host to the compiled WebGPU `@fragment` shader.
type Params =
  { time :: Number
  , aspect :: Number
  , mouse :: Vec2
  , accent :: Vec3
  , pulse :: Number
  , targetIdx :: Number
  , mode :: SpectrumMode
  }

-- | Raymarch intersection result wrapped in standard `Data.Maybe.Maybe Hit`.
type Hit =
  { dist :: Number
  , pos :: Vec3
  , matId :: Int
  }

type Sample =
  { d :: Number
  , matId :: Int
  }

type MarchResult =
  { hit :: Maybe Hit
  , glow :: Number
  }

-- | Smooth polynomial minimum (Inigo Quilez) for subtle optical bevels and blending.
smin :: Number -> Number -> Number -> Number
smin a b k =
  let
    kk = Math.maxF 0.0001 k
    h = Math.clampF (0.5 + 0.5 * (b - a) / kk) 0.0 1.0
  in
    Math.mix b a h - kk * h * (1.0 - h)

-- | Smooth polynomial maximum for crisp beveled crystal facet intersections.
smax :: Number -> Number -> Number -> Number
smax a b k = negate (smin (negate a) (negate b) k)

-- | Polymorphic SDF smooth union combinator.
smoothUnionSdf :: forall a b. Sdf a => Sdf b => Number -> a -> b -> Vec3 -> Number
smoothUnionSdf k a b p = smin (evalSdf a p) (evalSdf b p) k

-- | Polymorphic SDF intersection combinator.
intersectSdf :: forall a b. Sdf a => Sdf b => a -> b -> Vec3 -> Number
intersectSdf a b p = Math.maxF (evalSdf a p) (evalSdf b p)

rotX :: Number -> Vec3 -> Vec3
rotX a (Vec3 x y z) =
  let
    c = Math.cos a
    s = Math.sin a
  in
    vec3 x (c * y - s * z) (s * y + c * z)

rotY :: Number -> Vec3 -> Vec3
rotY a (Vec3 x y z) =
  let
    c = Math.cos a
    s = Math.sin a
  in
    vec3 (c * x + s * z) y (negate s * x + c * z)

rotZ :: Number -> Vec3 -> Vec3
rotZ a (Vec3 x y z) =
  let
    c = Math.cos a
    s = Math.sin a
  in
    vec3 (c * x - s * y) (s * x + c * y) z

-- | Safe power helper preventing NaN on zero or negative bases in WGSL.
safePow :: Number -> Number -> Number
safePow base expo = Math.pow (Math.maxF 0.0001 base) expo

-- | Exact Snell law refraction with Total Internal Reflection fallback.
refract3 :: Vec3 -> Vec3 -> Number -> Vec3
refract3 i n eta =
  let
    ndi = dot3 n i
    k = 1.0 - eta * eta * (1.0 - ndi * ndi)
  in
    if k < 0.0 then
      reflect3 i n
    else
      normalize3 (sub3 (scale3 eta i) (scale3 (eta * ndi + Math.sqrt (Math.maxF 0.0 k)) n))

-- | Beveled 3D box SDF.
sdBox3 :: Vec3 -> Vec3 -> Number -> Number
sdBox3 p b r =
  let
    q = sub3 (abs3 p) b
    outside = length3 (max3 q (vec3 0.0 0.0 0.0))
    inside = Math.minF (Math.maxF (vec3X q) (Math.maxF (vec3Y q) (vec3Z q))) 0.0
  in
    outside + inside - r

-- | Safe bound octahedron SDF with flat planar faces (Lipschitz <= 1).
sdOctaBound :: Vec3 -> Number -> Number
sdOctaBound p s =
  let
    q = abs3 p
  in
    (vec3X q + vec3Y q + vec3Z q - s) * 0.57735027

-- | Sovereign 16-facet jewel cut: elongated primary octahedron intersected with a
-- | 45-degree rotated secondary crown/pavilion cut and subtle girdle truncation.
instance Sdf OctaCrystal where
  evalSdf (OctaCrystal center size bevel) p =
    let
      q = sub3 p center
      -- Elongate vertically for an iconic tall sovereign prism silhouette
      pMain = vec3 (vec3X q * 1.16) (vec3Y q * 0.78) (vec3Z q * 1.16)
      dOct1 = sdOctaBound pMain size / 1.16
      -- 45-degree rotated secondary facet planes create 16 crisp diamond faces
      qRot = rotY 0.78539816 q
      pSec = vec3 (vec3X qRot * 1.24) (vec3Y qRot * 0.86) (vec3Z qRot * 1.24)
      dOct2 = sdOctaBound pSec (size * 1.09) / 1.24
      -- Subtle flat crown and culet tip cut for luxury gem proportions
      dCap = Math.abs (vec3Y q) - size * 1.10
      dCut = smax (smax dOct1 dOct2 (bevel * 1.15)) dCap (bevel * 1.0)
    in
      dCut - bevel * 0.25

-- | Exact 3D crystalline chevron bracket (`<` when dirSign < 0, `>` when dirSign > 0).
instance Sdf ChevronPrism where
  evalSdf (ChevronPrism center dims dirSign) p =
    let
      q = sub3 p center
      armLen = vec3X dims
      thick = vec3Y dims
      depth = vec3Z dims
      qx = vec3X q * dirSign
      qy = Math.abs (vec3Y q)
      qz = vec3Z q
      -- 43-degree crisp chevron arm matching PureScript emblem geometry
      ca = 0.7313537
      sa = 0.6819984
      mx = negate (0.5 * armLen * ca)
      my = 0.5 * armLen * sa
      dx = qx - mx
      dy = qy - my
      u = dx * negate ca + dy * sa
      v = dx * sa + dy * ca
    in
      sdBox3 (vec3 u v qz) (vec3 (0.5 * armLen) thick depth) 0.010

-- | Precision optical orbital ring (beveled torus in XZ plane).
instance Sdf OrbitalRing where
  evalSdf (OrbitalRing center major minor) p =
    let
      q = sub3 p center
      ring = length2 (vec2 (vec3X q) (vec3Z q)) - major
    in
      length2 (vec2 ring (vec3Y q)) - minor

pickClosest :: Sample -> Sample -> Sample
pickClosest a b = if a.d < b.d then a else b

-- | Transform point into the crystal's slowly levitating, tilted local frame.
toCrystalFrame :: Params -> Vec3 -> Vec3
toCrystalFrame params p =
  let
    t = params.time
    bob = Math.sin (t * 1.15) * 0.06
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    spin = t * 0.36 + mx * 0.36 + params.pulse * 0.16
    tiltX = 0.18 + Math.sin (t * 0.55) * 0.06 - my * 0.16
    tiltZ = negate 0.13 + Math.cos (t * 0.45) * 0.04
    q0 = sub3 p (vec3 0.0 bob 0.0)
  in
    rotY spin (rotZ tiltZ (rotX tiltX q0))

-- | Crystal-only SDF used both in scene evaluation and internal refraction exit tracing.
evalCrystalOnly :: Params -> Vec3 -> Number
evalCrystalOnly params p =
  let
    t = params.time
    q = toCrystalFrame params p
    pulseExpand = params.pulse * 0.028
    baseCrystal = OctaCrystal (vec3 0.0 0.0 0.0) (0.95 + pulseExpand) 0.011
    dBase = evalSdf baseCrystal q
  in
    case params.mode of
      ClassicPrism ->
        dBase

      DispersionWave ->
        let
          qy = vec3Y q
          qx = vec3X q
          ripple = Math.sin (qy * 11.0 - t * 3.4) * Math.cos (qx * 6.5 + t * 1.7) * 0.011
        in
          dBase + ripple

      LatticeForge ->
        -- Precision carved crystalline equatorial channels revealing an inner rotating core
        let
          qy = Math.abs (vec3Y q)
          groove1 = Math.maxF (qy - 0.055) (negate (length2 (vec2 (vec3X q) (vec3Z q)) - 0.48))
          groove2 = Math.maxF (Math.abs (qy - 0.34) - 0.042) (negate (length2 (vec2 (vec3X q) (vec3Z q)) - 0.36))
          dCarved = smax dBase (negate (Math.minF groove1 groove2)) 0.014
          coreA = OctaCrystal (vec3 0.0 0.0 0.0) (0.42 + 0.03 * Math.sin (t * 2.6)) 0.010
          coreB = OctaCrystal (vec3 0.0 0.0 0.0) 0.45 0.010
          dCore = intersectSdf coreA coreB (rotY (t * 0.9) q)
        in
          Math.minF dCarved dCore

-- | Full 3D optical centerpiece SDF:
-- |   matId 1 = Sovereign 16-facet Optical Crystal
-- |   matId 2 = Floating PureScript `< >` Crystalline Energy Chevrons
-- |   matId 3 = Precision Optical Orbital Refraction Ring(s)
mapScene :: Params -> Vec3 -> Sample
mapScene params p =
  let
    t = params.time
    bob = Math.sin (t * 1.15) * 0.06
    pRel = sub3 p (vec3 0.0 bob 0.0)

    dCrystal = evalCrystalOnly params p

    -- Iconic PureScript `<` and `>` crystalline brackets flanking the crystal
    chevSpread = case params.mode of
      ClassicPrism -> 1.28 + Math.sin (t * 1.4) * 0.032 + params.pulse * 0.065
      DispersionWave -> 1.35 + Math.sin (t * 1.9) * 0.05 + params.pulse * 0.08
      LatticeForge -> 1.30 + params.pulse * 0.055
    pChev = rotY (Math.sin (t * 0.42) * 0.16) (rotX (Math.cos (t * 0.35) * 0.06) pRel)
    chevDims = vec3 0.62 0.038 0.048
    leftChev = ChevronPrism (vec3 (negate chevSpread) 0.0 0.08) chevDims (-1.0)
    rightChev = ChevronPrism (vec3 chevSpread 0.0 (-0.08)) chevDims 1.0
    dChevs = Math.minF (evalSdf leftChev pChev) (evalSdf rightChev pChev)

    -- Tilted precision optical orbital refraction ring(s)
    pRing1 = rotY (t * 0.28) (rotZ (0.34 + Math.sin (t * 0.4) * 0.06) (rotX 1.18 pRel))
    ring1 = OrbitalRing (vec3 0.0 0.0 0.0) 1.50 0.022
    dRing1 = evalSdf ring1 pRing1

    dRings = case params.mode of
      DispersionWave ->
        let
          pRing2 = rotY (negate (t * 0.36)) (rotZ (-0.42) (rotX 1.02 pRel))
          ring2 = OrbitalRing (vec3 0.0 0.0 0.0) 1.64 0.017
        in
          Math.minF dRing1 (evalSdf ring2 pRing2)
      LatticeForge ->
        let
          pRing2 = rotY (negate (t * 0.24)) (rotZ (-0.34) (rotX 1.18 pRel))
          innerRing = OrbitalRing (vec3 0.0 0.0 0.0) 1.38 0.015
          outerRing = OrbitalRing (vec3 0.0 0.0 0.0) 1.56 0.019
          dCrossed = smoothUnionSdf 0.032 innerRing outerRing pRing2
        in
          Math.minF dRing1 dCrossed
      ClassicPrism ->
        dRing1

    s1 = { d: dCrystal, matId: 1 }
    s2 = { d: dChevs, matId: 2 }
    s3 = { d: dRings, matId: 3 }
  in
    pickClosest s1 (pickClosest s2 s3)

mapDist :: Params -> Vec3 -> Number
mapDist params p = (mapScene params p).d

-- | Tail-recursive sphere-tracing loop bounded to `[tStart, tEnd]` with subtle optical aura.
-- | Compiles directly to a single zero-allocation WGSL `loop`.
raymarchBounded :: Params -> Vec3 -> Vec3 -> Number -> Number -> Int -> MarchResult
raymarchBounded params ro rd tStart tEnd maxSteps =
  let
    go i t glow =
      if i >= maxSteps || t > tEnd then
        { hit: Nothing, glow }
      else
        let
          p = add3 ro (scale3 t rd)
          s = mapScene params p
          eps = 0.0011 * Math.maxF 1.0 (t * 0.35)
          -- Subtle controlled optical halo around crystal silhouette without washing out facets
          dPos = Math.maxF 0.03 s.d
          glowStep = 0.00075 / (0.065 + dPos * dPos * 6.5)
          glow' = glow + glowStep
        in
          if s.d < eps then
            { hit: Just { dist: t, pos: p, matId: s.matId }, glow: glow' }
          else
            go (i + 1) (t + s.d * 0.86) glow'
  in
    go 0 tStart 0.0

-- | Fast internal trace through the refracted crystal volume to estimate optical thickness
-- | and back-facet exit point for double-boundary RGB chromatic dispersion.
traceInternalExit :: Params -> Vec3 -> Vec3 -> { pos :: Vec3, thickness :: Number }
traceInternalExit params origin dir =
  let
    go i t =
      if i >= 14 || t > 2.4 then
        { pos: add3 origin (scale3 t dir), thickness: t }
      else
        let
          p = add3 origin (scale3 t dir)
          d = evalCrystalOnly params p
        in
          if d > 0.004 then
            { pos: p, thickness: t }
          else
            let
              stepLen = Math.maxF 0.055 (Math.abs d * 0.88)
            in
              go (i + 1) (t + stepLen)
  in
    go 0 0.08

-- | Tetrahedron finite-difference normal for the full scene SDF (4 evaluations).
calcNormal :: Params -> Vec3 -> Number -> Vec3
calcNormal params p e =
  let
    k1 = vec3 1.0 (-1.0) (-1.0)
    k2 = vec3 (-1.0) (-1.0) 1.0
    k3 = vec3 (-1.0) 1.0 (-1.0)
    k4 = vec3 1.0 1.0 1.0
    s1 = scale3 (mapDist params (add3 p (scale3 e k1))) k1
    s2 = scale3 (mapDist params (add3 p (scale3 e k2))) k2
    s3 = scale3 (mapDist params (add3 p (scale3 e k3))) k3
    s4 = scale3 (mapDist params (add3 p (scale3 e k4))) k4
  in
    normalize3 (add3 (add3 s1 s2) (add3 s3 s4))

-- | Tetrahedron normal specifically for the crystal volume (used for back-facet exit refraction).
calcCrystalNormal :: Params -> Vec3 -> Vec3
calcCrystalNormal params p =
  let
    e = 0.0022
    k1 = vec3 1.0 (-1.0) (-1.0)
    k2 = vec3 (-1.0) (-1.0) 1.0
    k3 = vec3 (-1.0) 1.0 (-1.0)
    k4 = vec3 1.0 1.0 1.0
    s1 = scale3 (evalCrystalOnly params (add3 p (scale3 e k1))) k1
    s2 = scale3 (evalCrystalOnly params (add3 p (scale3 e k2))) k2
    s3 = scale3 (evalCrystalOnly params (add3 p (scale3 e k3))) k3
    s4 = scale3 (evalCrystalOnly params (add3 p (scale3 e k4))) k4
  in
    normalize3 (add3 (add3 s1 s2) (add3 s3 s4))

-- | Spectral palette for the 8 PureScript compilation target rays:
-- | 0 JS Gold | 1 Rust Ember | 2 Go Cyan | 3 Erlang Crimson
-- | 4 Python Azure | 5 PHP Violet | 6 WGSL Neon Plasma | 7 Scheme Emerald
targetSpectrumColor :: Int -> Vec3
targetSpectrumColor idx =
  if idx == 0 then vec3 1.00 0.80 0.08
  else if idx == 1 then vec3 1.00 0.38 0.10
  else if idx == 2 then vec3 0.04 0.86 1.00
  else if idx == 3 then vec3 1.00 0.14 0.40
  else if idx == 4 then vec3 0.18 0.56 1.00
  else if idx == 5 then vec3 0.62 0.30 1.00
  else if idx == 6 then vec3 0.98 0.16 0.88
  else vec3 0.08 0.94 0.52

-- | Saturated cosine spectral interference palette for thin-film iridescence and diamond fire.
spectralFire :: Number -> Vec3
spectralFire phase =
  vec3
    (0.50 + 0.50 * Math.cos (6.28318 * (phase + 0.00)))
    (0.50 + 0.50 * Math.cos (6.28318 * (phase + 0.33)))
    (0.50 + 0.50 * Math.cos (6.28318 * (phase + 0.67)))

-- | High-contrast darkroom jewelry studio environment map for crisp diamond facet reflections.
sampleStudioEnv :: Params -> Vec3 -> Vec3
sampleStudioEnv params dir =
  let
    dx = vec3X dir
    dy = vec3Y dir
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0

    -- Deep obsidian-sapphire studio dome creates rich dark mirror planes between highlights
    domeT = Math.clampF (dy * 0.5 + 0.5) 0.0 1.0
    baseDome = mix3 (vec3 0.0018 0.0035 0.011) (vec3 0.010 0.022 0.062) (safePow domeT 1.2)

    -- Razor-sharp overhead softbox strip for crisp luxury diamond reflections
    strip1Dir = normalize3 (vec3 (-0.42 + mx * 0.38) (0.78 + my * 0.24) 0.46)
    strip1 = safePow (Math.maxF (dot3 dir strip1Dir) 0.0) 56.0 * 1.45
    strip1Core = safePow (Math.maxF (dot3 dir strip1Dir) 0.0) 240.0 * 3.8

    -- Cool ice-sapphire rim fill on upper right back
    strip2Dir = normalize3 (vec3 (0.68 - mx * 0.22) 0.44 (-0.58))
    strip2 = safePow (Math.maxF (dot3 dir strip2Dir) 0.0) 36.0 * 0.85

    -- Incoming pure white PureScript source glint on left horizon
    inDir = normalize3 (vec3 (-0.94) 0.16 0.30)
    inGlow = safePow (Math.maxF (dot3 dir inDir) 0.0) 36.0 * (1.25 + params.pulse * 0.85)

    -- Vivid chromatic prism dispersion band glowing along the right exit horizon
    outDir = normalize3 (vec3 0.90 (-0.08) 0.42)
    outAmt = safePow (Math.maxF (dot3 dir outDir) 0.0) 9.0
    prismBand = spectralFire (dy * 1.15 + dx * 0.30 + params.time * 0.08)
    accentBand = mix3 prismBand params.accent (0.55 + 0.25 * params.pulse)
    rightGlow = scale3 (outAmt * (1.15 + params.pulse * 1.15)) accentBand

    -- Tight specular sparkle tracking the cursor
    glintDir = normalize3 (vec3 (mx * 0.68) (0.52 - my * 0.38) 0.72)
    glint = safePow (Math.maxF (dot3 dir glintDir) 0.0) 160.0 * 2.4
  in
    add3
      (add3 baseDome (scale3 (strip1 + strip1Core + inGlow + glint) (vec3 0.94 0.97 1.0)))
      (add3 (scale3 strip2 (vec3 0.38 0.66 1.0)) rightGlow)

-- | Physically-inspired optical crystal shading:
-- | Deep sapphire-obsidian glass body, double-boundary 3-channel RGB chromatic dispersion,
-- | sharp Fresnel mirror contrast, internal caustics, and razor-crisp facet-ridge glints.
shadeCrystal :: Params -> Vec3 -> Hit -> Vec3
shadeCrystal params rd hit =
  let
    n = calcNormal params hit.pos 0.0012
    nWide = calcNormal params hit.pos 0.017
    -- Sharp facet-ridge curvature highlights every seam between the 16 gem planes
    ridge = Math.clampF (length3 (sub3 n nWide) * 3.1) 0.0 1.0

    viewDir = neg3 rd
    ndotv = Math.clampF (dot3 n viewDir) 0.0 1.0
    -- Diamond Fresnel reflectance (n ~ 2.4 -> F0 ~ 0.16)
    fresnel = 0.14 + 0.86 * safePow (1.0 - ndotv) 3.8

    -- First boundary Snell refraction across 3 chromatic channels (R / G / B IORs)
    refrR1 = refract3 rd n (1.0 / 1.42)
    refrG1 = refract3 rd n (1.0 / 1.56)
    refrB1 = refract3 rd n (1.0 / 1.72)

    -- Trace central ray through crystal interior to back facet
    entryPos = sub3 hit.pos (scale3 0.035 n)
    exit = traceInternalExit params entryPos refrG1
    backN = neg3 (calcCrystalNormal params exit.pos)

    -- Second boundary exit refraction producing vivid RGB prism separation
    refrR2 = refract3 refrR1 backN 1.42
    refrG2 = refract3 refrG1 backN 1.56
    refrB2 = refract3 refrB1 backN 1.72

    envR = vec3X (sampleStudioEnv params refrR2)
    envG = vec3Y (sampleStudioEnv params refrG2)
    envB = vec3Z (sampleStudioEnv params refrB2)
    dispersedEnv = vec3 envR envG envB

    -- Deep midnight-sapphire Beer-Lambert glass absorption for rich jewel volume depth
    thick = exit.thickness
    absorb = vec3
      (Math.exp (negate (thick * 1.25)))
      (Math.exp (negate (thick * 0.82)))
      (Math.exp (negate (thick * 0.36)))
    transmitted = mul3 dispersedEnv absorb

    -- Vivid internal prismatic caustics and rainbow diamond fire (kept saturated, never milky)
    causticPhase = dot3 backN viewDir * 1.55 + thick * 0.65 + params.time * 0.10
    causticWave = safePow (Math.abs (Math.sin (vec3Y exit.pos * 6.5 + vec3X exit.pos * 4.8 - params.time * 1.8))) 4.0
    fireCol = mix3 (spectralFire causticPhase) params.accent (0.50 + 0.25 * params.pulse)
    internalFire = scale3 (0.14 + causticWave * 0.48 + params.pulse * 0.38) fireCol

    -- Crisp internal light corridor refracting the incoming white beam into target color
    bob = Math.sin (params.time * 1.15) * 0.06
    localPos = sub3 hit.pos (vec3 0.0 bob 0.0)
    corridorD = Math.abs (vec3Y localPos + vec3X localPos * 0.14)
    corridor = Math.exp (negate (corridorD * corridorD * 36.0)) * (0.20 + params.pulse * 0.48)
    corridorSplit = Math.smoothstep (-0.22) 0.40 (vec3X localPos)
    corridorCol = scale3 corridor (mix3 (vec3 0.92 0.97 1.0) (mix3 (spectralFire (vec3Y localPos * 3.0 + 0.15)) params.accent 0.70) corridorSplit)

    -- Subtle glowing core spark deep inside the faceted gem
    coreDist = length3 localPos
    heartGlow = Math.exp (negate (coreDist * coreDist * 4.2)) * (0.14 + params.pulse * 0.38)
    heartCol = scale3 heartGlow (mix3 (vec3 0.42 0.72 1.0) params.accent 0.78)

    -- Mirror reflection on the outer diamond facet
    reflDir = reflect3 rd n
    reflCol = sampleStudioEnv params reflDir

    -- Interactive mouse spotlight & sharp studio key highlight
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    keyDir = normalize3 (vec3 (-0.38 + mx * 0.48) (0.76 + my * 0.28) 0.62)
    halfKey = normalize3 (add3 keyDir viewDir)
    specTight = safePow (Math.maxF (dot3 n halfKey) 0.0) 240.0 * 3.2
    specBroad = safePow (Math.maxF (dot3 n halfKey) 0.0) 32.0 * 0.24

    -- Accent rim fire catching the right exit facets
    rimDir = normalize3 (vec3 0.88 (-0.12) 0.44)
    rimAmt = safePow (Math.maxF (dot3 n rimDir) 0.0) 5.0 * (0.55 + params.pulse * 0.75)
    rimLight = scale3 rimAmt params.accent

    -- Razor-sharp gleaming edge highlights along every diamond facet seam
    edgeGlow = scale3 (ridge * (0.42 + fresnel * 0.85 + params.pulse * 0.65)) (mix3 (vec3 0.88 0.95 1.0) params.accent 0.52)

    interior = add3 (add3 (scale3 1.15 transmitted) internalFire) (add3 heartCol corridorCol)
    surface = mix3 interior (scale3 1.10 reflCol) fresnel
  in
    add3
      (add3 surface (scale3 (specTight + specBroad) (vec3 1.0 0.99 0.98)))
      (add3 rimLight edgeGlow)

-- | Shade floating PureScript `< >` crystalline chevrons (smoked sapphire glass + vivid accent bevel).
shadeChevron :: Params -> Vec3 -> Hit -> Vec3
shadeChevron params rd hit =
  let
    n = calcNormal params hit.pos 0.0014
    nWide = calcNormal params hit.pos 0.015
    bevelEdge = Math.clampF (length3 (sub3 n nWide) * 2.6) 0.0 1.0
    viewDir = neg3 rd
    ndotv = Math.clampF (dot3 n viewDir) 0.0 1.0
    fresnel = 0.14 + 0.86 * safePow (1.0 - ndotv) 3.4

    refl = sampleStudioEnv params (reflect3 rd n)
    refr = scale3 0.38 (sampleStudioEnv params (refract3 rd n (1.0 / 1.50)))

    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    keyDir = normalize3 (vec3 (-0.3 + mx * 0.45) (0.8 + my * 0.25) 0.6)
    spec = safePow (Math.maxF (dot3 n (normalize3 (add3 keyDir viewDir))) 0.0) 128.0 * 1.9

    -- Deep smoked sapphire crystal core with blazing accent-lit beveled edges
    body = mix3 (vec3 0.016 0.026 0.058) refr 0.60
    edgeFire = scale3 (bevelEdge * (0.46 + params.pulse * 0.85) + fresnel * 0.26) (mix3 (vec3 0.78 0.90 1.0) params.accent 0.68)
  in
    add3 (add3 (mix3 body refl fresnel) (scale3 spec (vec3 0.96 0.98 1.0))) edgeFire

-- | Shade tilted precision optical orbital refraction ring (anodized obsidian titanium + photon arc).
shadeOrbitalRing :: Params -> Vec3 -> Hit -> Vec3
shadeOrbitalRing params rd hit =
  let
    n = calcNormal params hit.pos 0.0016
    viewDir = neg3 rd
    ndotv = Math.clampF (dot3 n viewDir) 0.0 1.0
    fresnel = 0.16 + 0.84 * safePow (1.0 - ndotv) 3.2
    refl = sampleStudioEnv params (reflect3 rd n)

    -- Crisp traveling orbital photon arc racing around the ring perimeter
    ang = Math.atan2 (vec3Z hit.pos) (vec3X hit.pos)
    arc1 = safePow (Math.maxF 0.0 (Math.cos (ang - params.time * 1.45))) 14.0
    arc2 = safePow (Math.maxF 0.0 (Math.cos (ang + params.time * 0.95 + 2.4))) 18.0
    energyArc = scale3 (arc1 * (0.95 + params.pulse * 1.7) + arc2 * 0.45) (mix3 params.accent (vec3 1.0 0.98 0.95) 0.24)

    metalBase = mix3 (vec3 0.014 0.022 0.044) refl (0.48 + 0.42 * fresnel)
  in
    add3 metalBase energyArc

-- | Strictly positive-domain 2D hash helpers (eliminates negative-fract edge discontinuities).
hash21 :: Vec2 -> Number
hash21 p =
  let
    px = Math.fract (vec2X p * 0.1031)
    py = Math.fract (vec2Y p * 0.1030)
    pz = Math.fract (vec2X p * 0.0973)
    d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33)
    ax = px + d
    ay = py + d
    az = pz + d
  in
    Math.fract ((ax + ay) * az)

hash22 :: Vec2 -> Vec2
hash22 p =
  let
    h1 = hash21 p
    h2 = hash21 (vec2 (vec2X p + 17.31) (vec2Y p + 31.17))
  in
    vec2 h1 h2

-- | Seamless procedural Voronoi obsidian crystal facet field for the deep dark mineral cavern wall.
mineralCavern :: Params -> Vec2 -> Vec2 -> Vec3
mineralCavern params screenP prismCenter =
  let
    -- Shift into strictly positive domain (+37.0) so floor and local fractional coords stay seamless
    px = vec2X screenP * 4.4 + 37.0
    py = vec2Y screenP * 4.4 + 37.0
    ix = Math.floor px
    iy = Math.floor py
    fx = px - ix
    fy = py - iy

    -- Unrolled 3x3 cell search for closest and second-closest facet sites
    checkCell ox oy acc =
      let
        cell = vec2 (ix + ox) (iy + oy)
        rnd = hash22 cell
        sx = ox + 0.15 + 0.70 * vec2X rnd
        sy = oy + 0.15 + 0.70 * vec2Y rnd
        dx = sx - fx
        dy = sy - fy
        dist2 = dx * dx + dy * dy
      in
        if dist2 < acc.d1 then
          { d1: dist2, d2: acc.d1, id: rnd }
        else if dist2 < acc.d2 then
          { d1: acc.d1, d2: dist2, id: acc.id }
        else
          acc

    initAcc = { d1: 9.0, d2: 9.0, id: vec2 0.5 0.5 }
    r0 = checkCell (-1.0) (-1.0) (checkCell 0.0 (-1.0) (checkCell 1.0 (-1.0) initAcc))
    r1 = checkCell (-1.0) 0.0 (checkCell 0.0 0.0 (checkCell 1.0 0.0 r0))
    r2 = checkCell (-1.0) 1.0 (checkCell 0.0 1.0 (checkCell 1.0 1.0 r1))

    -- Crisp mineral ridge line between adjacent obsidian crystal facets
    edgeDist = Math.sqrt (Math.maxF 0.0 r2.d2) - Math.sqrt (Math.maxF 0.0 r2.d1)
    ridgeLine = 1.0 - Math.smoothstep 0.0 0.052 edgeDist

    -- Per-facet tilted surface normal
    fnx = (vec2X r2.id - 0.5) * 0.85
    fny = (vec2Y r2.id - 0.5) * 0.85
    fNorm = normalize3 (vec3 fnx fny 1.0)

    -- Distance and direction to the floating prism
    toPrism = vec2 (vec2X prismCenter - vec2X screenP) (vec2Y prismCenter - vec2Y screenP)
    prismDist = length2 toPrism
    prismLightDir = normalize3 (vec3 (vec2X toPrism) (vec2Y toPrism) 0.52)
    prismNdotL = Math.maxF (dot3 fNorm prismLightDir) 0.0
    prismFalloff = Math.exp (negate (prismDist * prismDist * 2.8))

    -- Interactive cursor light glancing directly under the pointer across obsidian facets
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0 * 0.5 * params.aspect
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0 * 0.5
    toMouse = vec2 (mx - vec2X screenP) (my - vec2Y screenP)
    mouseDist = length2 toMouse
    mouseDir = normalize3 (vec3 (vec2X toMouse) (vec2Y toMouse) 0.40)
    mouseSpec = safePow (Math.maxF (dot3 fNorm mouseDir) 0.0) 14.0 * Math.exp (negate (mouseDist * mouseDist * 4.5)) * 0.048

    -- Expanding radial shockwave ring across the cavern facets during target switch pulse
    waveR = (1.0 - params.pulse) * 1.45
    waveBand = Math.exp (negate ((prismDist - waveR) * (prismDist - waveR) * 48.0)) * params.pulse

    -- Deep calm obsidian base calibrated to harmonize with #080b14
    toneVar = vec2X r2.id
    obsidianBase = mix3 (vec3 0.0014 0.0024 0.0068) (vec3 0.0034 0.0054 0.0135) toneVar
    facetLit = scale3 (prismNdotL * prismFalloff * (0.022 + params.pulse * 0.032)) (mix3 (vec3 0.20 0.42 0.95) params.accent 0.65)
    ridgeGlow = scale3 (ridgeLine * (prismFalloff * 0.016 + waveBand * 0.095 + mouseSpec * 0.35)) (mix3 (vec3 0.36 0.64 1.0) params.accent 0.72)
    mouseGlow = scale3 mouseSpec (mix3 (vec3 0.60 0.80 1.0) params.accent 0.45)

    -- Atmospheric deep sapphire & accent nebula aura behind the prism
    nebula = scale3 (Math.exp (negate (prismDist * prismDist * 3.6)) * (0.022 + params.pulse * 0.028)) (mix3 (vec3 0.08 0.20 0.55) params.accent 0.52)
    nebulaCore = scale3 (Math.exp (negate (prismDist * prismDist * 13.0)) * (0.036 + params.pulse * 0.045)) (mix3 (vec3 0.35 0.62 1.0) params.accent 0.60)
  in
    add3 (add3 obsidianBase (add3 facetLit ridgeGlow)) (add3 mouseGlow (add3 nebula nebulaCore))

-- | Micro star-dust and crystalline bokeh motes drifting softly in the cavern aura.
starDustLayer :: Number -> Number -> Vec2 -> Vec3 -> Number -> Vec3
starDustLayer scaleVal speed screenP accent t =
  let
    px = vec2X screenP * scaleVal + 53.0
    py = vec2Y screenP * scaleVal - t * speed + 53.0
    ix = Math.floor px
    iy = Math.floor py
    fx = (px - ix) - 0.5
    fy = (py - iy) - 0.5
    rnd = hash22 (vec2 ix iy)
    ox = (vec2X rnd - 0.5) * 0.72
    oy = (vec2Y rnd - 0.5) * 0.72
    dx = fx - ox
    dy = fy - oy
    -- Diamond-shaped crystalline micro-mote metric
    dDia = (Math.abs dx + Math.abs dy) * 0.85 + Math.sqrt (dx * dx + dy * dy) * 0.45
    spark = Math.exp (negate (dDia * dDia * 210.0))
    twinkle = 0.40 + 0.60 * Math.sin (t * (1.8 + vec2X rnd * 2.4) + vec2Y rnd * 6.28318)
    gate = Math.step 0.58 (hash21 (vec2 (ix + 9.2) (iy + 4.7)))
    moteCol = mix3 (vec3 0.82 0.91 1.0) accent (Math.step 0.62 (vec2X rnd) * 0.75)
  in
    scale3 (spark * twinkle * gate * 0.16) moteCol

-- | Volumetric PureScript Optical Prism Beams:
-- | Left side: razor-crisp pure white incident beam entering the crystal.
-- | Right side: 8 jewel-toned chromatic target dispersion rays fanning across targets.
evalOpticalBeams :: Params -> Vec2 -> Number -> Vec3
evalOpticalBeams params relP wide =
  let
    bx = vec2X relP
    by = vec2Y relP
    t = params.time

    -- 1. Single pure white incident laser beam entering from mid-left into left crystal facet
    inCos = 0.98384
    inSin = 0.17903
    inAlong = negate (bx * inCos - (by - 0.01) * inSin)
    inPerp = Math.abs (bx * inSin + (by - 0.01) * inCos)
    -- Taper cleanly toward the left edge so Hero typography stays ultra-legible
    inMask = Math.smoothstep (-0.02) 0.16 inAlong * (1.0 - Math.smoothstep 0.36 (Math.mix 0.88 1.28 wide) inAlong)
    inCore = Math.exp (negate (inPerp * inPerp * 7800.0)) * 1.15
    inSheath = Math.exp (negate (inPerp * inPerp * 340.0)) * 0.13
    inFlow = 0.86 + 0.14 * Math.sin (inAlong * 20.0 + t * 5.2)
    inPulse = 1.0 + params.pulse * 0.55
    whiteBeam = scale3 (inMask * inFlow * inPulse)
      (add3 (scale3 inCore (vec3 1.0 0.99 1.0)) (scale3 inSheath (vec3 0.62 0.82 1.0)))

    -- 2. Eight crisp spectral target dispersion rays fanning outward to the right of the prism
    activeIdx = Math.modF (Math.maxF 0.0 params.targetIdx) 8.0
    fanSpread = case params.mode of
      ClassicPrism -> 1.0
      DispersionWave -> 1.24 + 0.07 * Math.sin (t * 1.6)
      LatticeForge -> 0.88

    -- Traveling photon crest racing down the spectrum whenever a target switches
    waveFront = (1.0 - params.pulse) * 1.05

    goBeam i acc =
      if i >= 8 then
        acc
      else
        let
          fi = Int.toNumber i
          frac = fi / 7.0
          ang = Math.mix (0.42 * fanSpread) (-0.54 * fanSpread) frac
          ca = Math.cos ang
          sa = Math.sin ang
          -- Beam emerges cleanly from right exit facet near (0.06, -0.005)
          rx = bx - 0.06
          ry = by + 0.005
          along = rx * ca + ry * sa
          perp = Math.abs (negate rx * sa + ry * ca)
          -- Crisp optical beam widening gently with diffraction along ray distance
          width = 0.0052 + Math.maxF 0.0 along * 0.028
          core = Math.exp (negate ((perp / width) * (perp / width) * 1.85))
          halo = Math.exp (negate ((perp / (width * 3.0)) * (perp / (width * 3.0)))) * 0.22

          -- Active target beam resonance and exact live accent color sync
          diff = Math.abs (fi - activeIdx)
          wrapDiff = Math.minF diff (8.0 - diff)
          actW = Math.exp (negate (wrapDiff * wrapDiff * 5.5))

          -- Traveling energy crest along the ray during target switch pulse
          crest = Math.exp (negate ((along - waveFront) * (along - waveFront) * 38.0)) * params.pulse
          flow = 0.88 + 0.12 * Math.sin (along * 16.0 - t * (3.6 + frac * 1.4) + fi * 0.9)

          alongMask = Math.smoothstep 0.03 0.20 along * Math.exp (negate (Math.maxF 0.0 along * 1.05))
          intensity = alongMask * flow * (0.24 + actW * (0.62 + params.pulse * 0.82) + crest * (0.30 + actW * 1.15))

          baseCol = targetSpectrumColor i
          beamCol = mix3 baseCol params.accent (actW * 0.72)
          -- Focused luminous filament inside the active ray (calibrated to preserve jewel saturation)
          hotCore = scale3 (core * alongMask * (0.04 + actW * (0.28 + crest * 0.58))) (mix3 beamCol (vec3 1.0 0.99 0.97) 0.42)
          contrib = add3 (scale3 ((core * 0.92 + halo) * intensity) beamCol) hotCore
        in
          goBeam (i + 1) (add3 acc contrib)

    spectralFan = goBeam 0 (vec3 0.0 0.0 0.0)

    -- 3. Subtle chromatic exit caustic flash at the right refraction face
    exitSparkD = length2 (vec2 (bx - 0.14) (by + 0.005))
    exitSpark = scale3 (Math.exp (negate (exitSparkD * exitSparkD * 52.0)) * (0.08 + params.pulse * 0.26)) (mix3 (vec3 1.0 0.98 0.96) params.accent 0.62)
  in
    add3 (add3 whiteBeam spectralFan) exitSpark

-- | ACES filmic tone mapping with NaN-safe sRGB gamma encoding.
toneMap :: Vec3 -> Vec3
toneMap x =
  let
    a = 2.51
    b = 0.03
    c = 2.43
    d = 0.59
    e = 0.14
    num = mul3 x (add3 (scale3 a x) (vec3 b b b))
    den = add3 (mul3 x (add3 (scale3 c x) (vec3 d d d))) (vec3 e e e)
    rx = vec3X num / Math.maxF 0.0001 (vec3X den)
    ry = vec3Y num / Math.maxF 0.0001 (vec3Y den)
    rz = vec3Z num / Math.maxF 0.0001 (vec3Z den)
    mapped = clamp3 (vec3 rx ry rz) (vec3 0.0001 0.0001 0.0001) (vec3 1.0 1.0 1.0)
  in
    pow3 mapped (vec3 0.454545 0.454545 0.454545)

-- | Exported PureScript WebGPU `@fragment` entrypoint: "The PureScript Optical Prism".
shadePixel :: Params -> Vec2 -> Vec4
shadePixel params uv =
  let
    u = vec2X uv
    v = vec2Y uv
    aspect = Math.maxF 0.4 params.aspect
    t = params.time

    -- Aspect-corrected Y-up viewport coordinates: height = 1.0, width = aspect
    sx = (u - 0.5) * aspect
    sy = 0.5 - v
    screenP = vec2 sx sy

    -- Responsive framing: right-of-center (~+0.41) on desktop, gently centered on mobile
    wide = Math.smoothstep 0.88 1.38 aspect
    cx = Math.minF 0.42 (aspect * 0.23) * wide
    cy = Math.mix 0.15 0.01 wide
    prismCenter = vec2 cx cy
    relP = vec2 (sx - cx) (sy - cy)

    -- 1. Deep obsidian faceted mineral cavern backdrop + twinkling bokeh motes
    cavern = mineralCavern params screenP prismCenter
    motes1 = starDustLayer 12.0 0.035 screenP params.accent t
    motes2 = starDustLayer 21.0 0.022 (vec2 (sx + 1.3) (sy - 0.7)) params.accent t
    moteAura = 0.20 + 0.80 * Math.exp (negate (dot2 relP relP * 2.5))
    backdrop = add3 cavern (scale3 moteAura (add3 motes1 (scale3 0.65 motes2)))

    -- 2. Incident pure white beam + 8-channel spectral target dispersion rays
    beams = evalOpticalBeams params relP wide

    -- 3. Tilt-shift 3D camera centered on the optical prism for zero perspective distortion
    zoom = Math.mix 1.30 1.0 wide
    px = vec2X relP * 2.0 * zoom
    py = vec2Y relP * 2.0 * zoom

    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    camYaw = mx * 0.26 + Math.sin (t * 0.24) * 0.055
    camPitch = my * 0.16 + 0.13 + Math.cos (t * 0.19) * 0.028
    camDist = 4.65
    ro = rotY camYaw (rotX camPitch (vec3 0.0 0.0 camDist))

    fwd = normalize3 (neg3 ro)
    right = normalize3 (cross3 fwd (vec3 0.0 1.0 0.0))
    up = cross3 right fwd
    rd = normalize3 (add3 (add3 (scale3 px right) (scale3 py up)) (scale3 2.18 fwd))

    -- Fast analytic bounding-sphere early-out (R = 2.15) so ~70% of viewport skips raymarching
    bDot = dot3 ro rd
    cSph = dot3 ro ro - 4.6225
    disc = bDot * bDot - cSph

    sceneLinear =
      if disc < 0.0 then
        add3 backdrop beams
      else
        let
          sqrtDisc = Math.sqrt (Math.maxF 0.0 disc)
          tEnter = Math.maxF 0.1 (negate bDot - sqrtDisc)
          tLeave = Math.minF 9.0 (negate bDot + sqrtDisc)
          march = raymarchBounded params ro rd tEnter tLeave 58
          auraCol = scale3 (march.glow * (0.14 + params.pulse * 0.16)) (mix3 (vec3 0.35 0.66 1.0) params.accent 0.56)
        in
          case march.hit of
            Nothing ->
              add3 (add3 backdrop beams) auraCol
            Just hit ->
              let
                shaded =
                  if hit.matId == 1 then
                    shadeCrystal params rd hit
                  else if hit.matId == 2 then
                    shadeChevron params rd hit
                  else
                    shadeOrbitalRing params rd hit
                -- Subtle volumetric scatter wrap so beams kiss the crystal edges cleanly
                beamWrap = scale3 0.13 beams
              in
                add3 (add3 shaded beamWrap) (scale3 0.16 auraCol)

    -- 4. Left-half obsidian contrast veil for razor-crisp Hero typography readability
    leftVeil = 1.0 - wide * 0.66 * (1.0 - Math.smoothstep 0.10 0.54 u)
    -- Mobile bottom contrast veil behind stacked hero text
    mobileVeil = 1.0 - (1.0 - wide) * 0.56 * Math.smoothstep 0.40 0.78 v
    -- Soft cinematic edge vignette
    vig = 1.0 - ((u - 0.5) * (u - 0.5) * 0.32 + (v - 0.5) * (v - 0.5) * 0.40)
    exposed = scale3 (Math.clampF (leftVeil * mobileVeil * vig) 0.22 1.02) sceneLinear

    -- 5. ACES filmic tone map + seamless dissolve into page background #080b14 at bottom edge
    srgb = toneMap exposed
    pageBg = vec3 0.0314 0.0431 0.0784
    bottomFade = Math.smoothstep 0.87 1.0 v
    finalCol = mix3 srgb pageBg bottomFade
  in
    vec4 (vec3X finalCol) (vec3Y finalCol) (vec3Z finalCol) 1.0
