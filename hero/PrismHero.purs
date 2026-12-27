module PrismHero
  ( SpectrumMode(..)
  , Params
  , Hit
  , class Sdf
  , evalSdf
  , smoothUnionSdf
  , intersectSdf
  , OctaCrystal(..)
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

type CometEnvelope =
  { bead :: Number
  , tail :: Number
  }

-- | Precomputed 3x3 orthonormal rotation basis (World -> Local) stored as rows.
-- | Hoists all per-frame trig out of the 56-step raymarch loop for sub-2ms Metal WebGPU frames.
type Basis3 =
  { rx :: Vec3
  , ry :: Vec3
  , rz :: Vec3
  }

-- | Precomputed per-frame rigid transforms, subtle eccentric centers, radii, and conjunction
-- | resonance for the levitating crystal and 3 nested 360-degree gyroscopic armillary rings.
type SceneRig =
  { bob :: Number
  , crystal :: Basis3
  , ring1 :: Basis3
  , ring2 :: Basis3
  , ring3 :: Basis3
  , o1 :: Vec3
  , o2 :: Vec3
  , o3 :: Vec3
  , r1 :: Number
  , r2 :: Number
  , r3 :: Number
  , conj :: Number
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

rotXCS :: Number -> Number -> Vec3 -> Vec3
rotXCS c s (Vec3 x y z) = vec3 x (c * y - s * z) (s * y + c * z)

rotYCS :: Number -> Number -> Vec3 -> Vec3
rotYCS c s (Vec3 x y z) = vec3 (c * x + s * z) y ((0.0 - s) * x + c * z)

rotZCS :: Number -> Number -> Vec3 -> Vec3
rotZCS c s (Vec3 x y z) = vec3 (c * x - s * y) (s * x + c * y) z

-- | Apply orthonormal World -> Local rotation basis using 3 hardware dot products (zero trig).
applyBasis :: Basis3 -> Vec3 -> Vec3
applyBasis b p = vec3 (dot3 b.rx p) (dot3 b.ry p) (dot3 b.rz p)

-- | Transpose-apply Local -> World rotation for transforming local ring tangents back to world space.
applyBasisT :: Basis3 -> Vec3 -> Vec3
applyBasisT b v =
  add3
    (add3 (scale3 (vec3X v) b.rx) (scale3 (vec3Y v) b.ry))
    (scale3 (vec3Z v) b.rz)

-- | Construct a true 3D gyroscopic precession + nutation + axial-spin rotation basis (World -> Local).
-- | Applies world-Y precession BEFORE the X/Z tilt so the ring's tilted orbital plane genuinely tumbles
-- | in 3D space, then applies local-Y axial spin so nodes and engraved graduations glide along the ring.
makeGyroBasis :: Number -> Number -> Number -> Number -> Basis3
makeGyroBasis precessY tiltX tiltZ spinA =
  let
    cp = Math.cos precessY
    sp = Math.sin precessY
    cx = Math.cos tiltX
    sx = Math.sin tiltX
    cz = Math.cos tiltZ
    sz = Math.sin tiltZ
    ca = Math.cos spinA
    sa = Math.sin spinA
    xf v = rotYCS ca sa (rotZCS cz sz (rotXCS cx sx (rotYCS cp sp v)))
    c0 = xf (vec3 1.0 0.0 0.0)
    c1 = xf (vec3 0.0 1.0 0.0)
    c2 = xf (vec3 0.0 0.0 1.0)
  in
    { rx: vec3 (vec3X c0) (vec3X c1) (vec3X c2)
    , ry: vec3 (vec3Y c0) (vec3Y c1) (vec3Y c2)
    , rz: vec3 (vec3Z c0) (vec3Z c1) (vec3Z c2)
    }

-- | Construct a smooth 3-axis (X, Y, Z) precession rotation basis (World -> Armillary Frame).
makePrecess3 :: Number -> Number -> Number -> Basis3
makePrecess3 gx gy gz =
  let
    cx = Math.cos gx
    sx = Math.sin gx
    cy = Math.cos gy
    sy = Math.sin gy
    cz = Math.cos gz
    sz = Math.sin gz
    xf v = rotZCS cz sz (rotXCS cx sx (rotYCS cy sy v))
    c0 = xf (vec3 1.0 0.0 0.0)
    c1 = xf (vec3 0.0 1.0 0.0)
    c2 = xf (vec3 0.0 0.0 1.0)
  in
    { rx: vec3 (vec3X c0) (vec3X c1) (vec3X c2)
    , ry: vec3 (vec3Y c0) (vec3Y c1) (vec3Y c2)
    , rz: vec3 (vec3Z c0) (vec3Z c1) (vec3Z c2)
    }

-- | Mount a child gimbal frame inside `parent` with a full 360-degree continuous pivot around
-- | a diametral X axis (rotated by azimuth `azY` in the parent's plane) plus a subtle oblique cant `cantZ`.
mountGimbalX :: Basis3 -> Number -> Number -> Number -> Basis3
mountGimbalX parent azY pivX cantZ =
  let
    cay = Math.cos azY
    say = Math.sin azY
    cpx = Math.cos pivX
    spx = Math.sin pivX
    ccz = Math.cos cantZ
    scz = Math.sin cantZ
    xf v = rotZCS ccz scz (rotXCS cpx spx (rotYCS cay say (applyBasis parent v)))
    c0 = xf (vec3 1.0 0.0 0.0)
    c1 = xf (vec3 0.0 1.0 0.0)
    c2 = xf (vec3 0.0 0.0 1.0)
  in
    { rx: vec3 (vec3X c0) (vec3X c1) (vec3X c2)
    , ry: vec3 (vec3Y c0) (vec3Y c1) (vec3Y c2)
    , rz: vec3 (vec3Z c0) (vec3Z c1) (vec3Z c2)
    }

-- | Mount a child gimbal frame inside `parent` with a full 360-degree continuous pivot around
-- | the perpendicular diametral Z axis (rotated by azimuth `azY`) plus a subtle oblique cant `cantX`.
mountGimbalZ :: Basis3 -> Number -> Number -> Number -> Basis3
mountGimbalZ parent azY pivZ cantX =
  let
    cay = Math.cos azY
    say = Math.sin azY
    cpz = Math.cos pivZ
    spz = Math.sin pivZ
    ccx = Math.cos cantX
    scx = Math.sin cantX
    xf v = rotXCS ccx scx (rotZCS cpz spz (rotYCS cay say (applyBasis parent v)))
    c0 = xf (vec3 1.0 0.0 0.0)
    c1 = xf (vec3 0.0 1.0 0.0)
    c2 = xf (vec3 0.0 0.0 1.0)
  in
    { rx: vec3 (vec3X c0) (vec3X c1) (vec3X c2)
    , ry: vec3 (vec3Y c0) (vec3Y c1) (vec3Y c2)
    , rz: vec3 (vec3Z c0) (vec3Z c1) (vec3Z c2)
    }

-- | Apply continuous in-plane axial ("spinning top") rotation around local Y so ring notches,
-- | studs, clasps, and photonic beads glide smoothly along each ring without affecting its plane normal.
spinBasis :: Basis3 -> Number -> Basis3
spinBasis frame spinA =
  let
    ca = Math.cos spinA
    sa = Math.sin spinA
    xf v = rotYCS ca sa (applyBasis frame v)
    c0 = xf (vec3 1.0 0.0 0.0)
    c1 = xf (vec3 0.0 1.0 0.0)
    c2 = xf (vec3 0.0 0.0 1.0)
  in
    { rx: vec3 (vec3X c0) (vec3X c1) (vec3X c2)
    , ry: vec3 (vec3Y c0) (vec3Y c1) (vec3Y c2)
    , rz: vec3 (vec3Z c0) (vec3Z c1) (vec3Z c2)
    }

-- | Compute smooth orbital conjunction resonance in [0, 1] peaking briefly whenever any two
-- | nested rings sweep past near-alignment in a clean scissor crossing.
evalConjunction :: Basis3 -> Basis3 -> Basis3 -> Number
evalConjunction r1 r2 r3 =
  let
    c12 = Math.abs (dot3 r1.ry r2.ry)
    c23 = Math.abs (dot3 r2.ry r3.ry)
    c13 = Math.abs (dot3 r1.ry r3.ry)
    cMax = Math.maxF c12 (Math.maxF c23 c13)
    c2 = cMax * cMax
    c4 = c2 * c2
  in
    c4 * c4

-- | Rotate a subtle pre-spin eccentric ring center into the ring's spun local frame once per pixel,
-- | so each ring spins smoothly around its own slightly off-center celestial axis without cam-wobble.
spinOffset :: Number -> Vec3 -> Vec3
spinOffset spinA cPlane = rotYCS (Math.cos spinA) (Math.sin spinA) cPlane

makeClassicRig :: Number -> Number -> Number -> Number -> Basis3 -> SceneRig
makeClassicRig bob t mx my crystal =
  -- True nested 360-degree gyroscopic armillary gimbals:
  -- Ring 3 (outer, r=1.47) sweeps continuously in X/Y/Z; Ring 2 (middle, r=1.33) pivots 360 deg
  -- inside Ring 3; Ring 1 (inner, r=1.18) pivots 360 deg perpendicularly inside Ring 2.
  -- Incommensurable frequencies sweep the full protective sphere while keeping scissor crossings
  -- crisp and brief (<= 0.6s). Pure C-infinity time motion (zero pulse/target geometric jumps!).
  let
    frame3 =
      makePrecess3
        (t * 0.37 + 0.96 - my * 0.14)
        (t * 0.47 + 0.42 + mx * 0.18)
        (t * 0.23 + 0.34)
    frame2 = mountGimbalX frame3 0.42 (t * 0.86 + 1.18) 0.08
    frame1 = mountGimbalZ frame2 0.56 (1.16 - t * 1.39) 0.07
    spin1 = t * 0.92 + 0.35
    spin2 = 1.15 - t * 0.64
    spin3 = t * 0.31 + 0.65
    ring1 = spinBasis frame1 spin1
    ring2 = spinBasis frame2 spin2
    ring3 = spinBasis frame3 spin3
  in
    { bob
    , crystal
    , ring1
    , ring2
    , ring3
    , o1: spinOffset spin1 (vec3 0.015 0.005 (-0.008))
    , o2: spinOffset spin2 (vec3 (-0.016) (-0.006) 0.012)
    , o3: spinOffset spin3 (vec3 0.014 (-0.008) 0.018)
    , r1: 1.18
    , r2: 1.33
    , r3: 1.47
    , conj: evalConjunction ring1 ring2 ring3
    }

makeWaveRig :: Number -> Number -> Number -> Number -> Basis3 -> SceneRig
makeWaveRig bob t mx my crystal =
  -- Energetic 360-degree nested gimbals sweeping rapidly across X, Y, and Z around the prism
  let
    frame3 =
      makePrecess3
        (t * 0.45 + 0.92 - my * 0.15)
        (t * 0.59 + 0.48 + mx * 0.20)
        (t * 0.28 + 0.30)
    frame2 = mountGimbalX frame3 0.46 (t * 1.08 + 1.22) 0.06
    frame1 = mountGimbalZ frame2 0.60 (1.12 - t * 1.72) 0.06
    spin1 = t * 1.24 + 0.25
    spin2 = 0.85 - t * 0.88
    spin3 = t * 0.46 + 0.45
    ring1 = spinBasis frame1 spin1
    ring2 = spinBasis frame2 spin2
    ring3 = spinBasis frame3 spin3
  in
    { bob
    , crystal
    , ring1
    , ring2
    , ring3
    , o1: spinOffset spin1 (vec3 0.014 0.004 (-0.009))
    , o2: spinOffset spin2 (vec3 (-0.015) (-0.005) 0.011)
    , o3: spinOffset spin3 (vec3 0.013 (-0.007) 0.017)
    , r1: 1.16
    , r2: 1.30
    , r3: 1.44
    , conj: evalConjunction ring1 ring2 ring3
    }

makeForgeRig :: Number -> Number -> Number -> Number -> Basis3 -> SceneRig
makeForgeRig bob t mx my crystal =
  -- Stately heavy-brass astronomical 360-degree gimbals with measured sovereign sweep
  let
    frame3 =
      makePrecess3
        (t * 0.29 + 1.02 - my * 0.12)
        (t * 0.39 + 0.46 + mx * 0.16)
        (t * 0.18 + 0.36)
    frame2 = mountGimbalX frame3 0.36 (t * 0.68 + 1.24) 0.10
    frame1 = mountGimbalZ frame2 0.50 (1.20 - t * 1.11) 0.09
    spin1 = t * 0.78 + 0.52
    spin2 = 0.78 - t * 0.56
    spin3 = t * 0.26 + 0.40
    ring1 = spinBasis frame1 spin1
    ring2 = spinBasis frame2 spin2
    ring3 = spinBasis frame3 spin3
  in
    { bob
    , crystal
    , ring1
    , ring2
    , ring3
    , o1: spinOffset spin1 (vec3 0.014 0.004 (-0.006))
    , o2: spinOffset spin2 (vec3 (-0.014) (-0.005) 0.011)
    , o3: spinOffset spin3 (vec3 0.012 (-0.006) 0.016)
    , r1: 1.18
    , r2: 1.33
    , r3: 1.47
    , conj: evalConjunction ring1 ring2 ring3
    }

-- | Precompute rigid bases for the floating crystal and all 3 armillary rings once per pixel.
-- | Strictly decoupled from `params.pulse` and `params.targetIdx` for 100% jump-free C-infinity motion.
makeSceneRig :: Params -> SceneRig
makeSceneRig params =
  let
    t = params.time
    bob = Math.sin (t * 1.15) * 0.055
    mx = Math.clampF (vec2X params.mouse) (0.0 - 1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (0.0 - 1.0) 1.0

    -- Crystal frame: uninterrupted levitating spin + gentle mouse parallax (zero pulse jump)
    cSpin = t * 0.36 + mx * 0.36
    cTiltX = 0.18 + Math.sin (t * 0.55) * 0.06 - my * 0.16
    cTiltZ = Math.cos (t * 0.45) * 0.04 - 0.13
    crystal = makeGyroBasis 0.0 cTiltX cTiltZ cSpin
  in
    case params.mode of
      ClassicPrism -> makeClassicRig bob t mx my crystal
      DispersionWave -> makeWaveRig bob t mx my crystal
      LatticeForge -> makeForgeRig bob t mx my crystal

-- | Safe power helper preventing NaN on zero or negative bases in WGSL.
safePow :: Number -> Number -> Number
safePow base expo = Math.pow (Math.maxF 0.0001 base) expo

-- | Approximate sRGB-to-linear transfer so beam hues retain deep jewel saturation after ACES + gamma.
toLinear :: Vec3 -> Vec3
toLinear c = mul3 c c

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

-- | Precision machined chamfered armillary ring band in local XZ plane.
-- | Rounded rectangular horological cross-section (exact Lipschitz <= 1) catches crisp bevel glints.
instance Sdf OrbitalRing where
  evalSdf (OrbitalRing center major minor) p =
    let
      q = sub3 p center
      ring = length2 (vec2 (vec3X q) (vec3Z q)) - major
      dx = Math.abs ring - minor * 1.02
      dy = Math.abs (vec3Y q) - minor * 0.52
      dOut = length2 (vec2 (Math.maxF dx 0.0) (Math.maxF dy 0.0))
      dIn = Math.minF (Math.maxF dx dy) 0.0
    in
      dOut + dIn - minor * 0.36

pickClosest :: Sample -> Sample -> Sample
pickClosest a b = if a.d < b.d then a else b

-- | Asymmetric periodic photonic comet envelope on phase in [0, 1):
-- | sharp luminous bead head at u = 0.14 with a smooth trailing comet tail behind it (u > 0.14).
-- | Strictly C1-continuous across the 0/1 wrap boundary.
cometParts :: Number -> Number -> Number -> CometEnvelope
cometParts phase headSharp tailDecay =
  let
    u = Math.fract phase
    du = u - 0.14
    dWrap = Math.minF (Math.abs du) (1.0 - Math.abs du)
    behind = if du >= 0.0 then du else du + 1.0
    bead = Math.exp (negate (dWrap * dWrap * headSharp))
    tail =
      Math.exp (negate (behind * tailDecay))
        * Math.smoothstep 0.0 0.045 behind
        * (1.0 - Math.smoothstep 0.72 0.96 behind)
  in
    { bead, tail }

-- | Crystal-only SDF evaluated with precomputed SceneRig (zero per-step trig).
evalCrystalOnly :: Params -> SceneRig -> Vec3 -> Number
evalCrystalOnly params rig p =
  let
    t = params.time
    q = applyBasis rig.crystal (sub3 p (vec3 0.0 rig.bob 0.0))
    baseCrystal = OctaCrystal (vec3 0.0 0.0 0.0) 0.92 0.011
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
          groove1 = Math.maxF (qy - 0.055) (negate (length2 (vec2 (vec3X q) (vec3Z q)) - 0.46))
          groove2 = Math.maxF (Math.abs (qy - 0.33) - 0.040) (negate (length2 (vec2 (vec3X q) (vec3Z q)) - 0.35))
          dCarved = smax dBase (negate (Math.minF groove1 groove2)) 0.014
          coreA = OctaCrystal (vec3 0.0 0.0 0.0) (0.40 + 0.03 * Math.sin (t * 2.6)) 0.010
          coreB = OctaCrystal (vec3 0.0 0.0 0.0) 0.43 0.010
          dCore = intersectSdf coreA coreB (rotY (t * 0.9) q)
        in
          Math.minF dCarved dCore

-- | Pure 3D optical centerpiece SDF (zero cluttering brackets around the crystal silhouette):
-- |   matId 1 = Sovereign 16-facet Diamond-Sapphire Optical Crystal
-- |   matId 2 = Inner Precision Armillary Ring (R=1.18, 2 diametrically opposite photonic energy nodes)
-- |   matId 3 = Middle Astrolabe Graduation Ring (R=1.33, counter-rotating with 4 cardinal compass studs)
-- |   matId 4 = Outer Hextech Brass-Gold Frame Ring (R=1.47, slow majestic precession + twin gimbal clasps)
mapScene :: Params -> SceneRig -> Vec3 -> Sample
mapScene params rig p =
  let
    pRel = sub3 p (vec3 0.0 rig.bob 0.0)
    dCrystal = evalCrystalOnly params rig p

    -- Inner Ring (matId 2): sleek beveled band + 2 diametrically opposite sculptural photonic nodes
    q1 = sub3 (applyBasis rig.ring1 pRel) rig.o1
    ring1 = OrbitalRing (vec3 0.0 0.0 0.0) rig.r1 0.015
    dBand1 = evalSdf ring1 q1
    dNodes1 = length3 (vec3 (Math.abs (vec3X q1) - rig.r1) (vec3Y q1) (vec3Z q1)) - 0.040
    dRing1 = smin dBand1 dNodes1 0.016

    -- Middle Ring (matId 3): counter-rotating precision astrolabe band + 4 cardinal compass studs
    q2 = sub3 (applyBasis rig.ring2 pRel) rig.o2
    ring2 = OrbitalRing (vec3 0.0 0.0 0.0) rig.r2 0.013
    dBand2 = evalSdf ring2 q2
    ax2 = Math.abs (vec3X q2)
    az2 = Math.abs (vec3Z q2)
    dStuds2 = length3 (vec3 (Math.maxF ax2 az2 - rig.r2) (vec3Y q2) (Math.minF ax2 az2)) - 0.025
    dRing2 = smin dBand2 dStuds2 0.010

    -- Outer Ring (matId 4): majestic slow-precessing Hextech frame band + twin gimbal pivot clasps
    q3 = sub3 (applyBasis rig.ring3 pRel) rig.o3
    ring3 = OrbitalRing (vec3 0.0 0.0 0.0) rig.r3 0.016
    dBand3 = case params.mode of
      LatticeForge ->
        -- Subtle double-bevel forge trim along the outer astronomical frame ring
        let
          trimRing = OrbitalRing (vec3 0.0 0.0 0.0) (rig.r3 - 0.024) 0.008
        in
          smoothUnionSdf 0.012 ring3 trimRing q3
      ClassicPrism ->
        evalSdf ring3 q3
      DispersionWave ->
        evalSdf ring3 q3
    dClasps3 = length3 (vec3 (vec3X q3) (vec3Y q3) (Math.abs (vec3Z q3) - rig.r3)) - 0.029
    dRing3 = smin dBand3 dClasps3 0.012

    sCrystal = { d: dCrystal, matId: 1 }
    sInner = { d: dRing1, matId: 2 }
    sMiddle = { d: dRing2, matId: 3 }
    sOuter = { d: dRing3, matId: 4 }
  in
    pickClosest (pickClosest sCrystal sInner) (pickClosest sMiddle sOuter)

mapDist :: Params -> SceneRig -> Vec3 -> Number
mapDist params rig p = (mapScene params rig p).d

-- | Tail-recursive sphere-tracing loop bounded to `[tStart, tEnd]` with subtle optical aura.
-- | Compiles directly to a single zero-allocation WGSL `loop`.
raymarchBounded :: Params -> SceneRig -> Vec3 -> Vec3 -> Number -> Number -> Int -> MarchResult
raymarchBounded params rig ro rd tStart tEnd maxSteps =
  let
    go i t glow =
      if i >= maxSteps || t > tEnd then
        { hit: Nothing, glow }
      else
        let
          p = add3 ro (scale3 t rd)
          s = mapScene params rig p
          eps = 0.0011 * Math.maxF 1.0 (t * 0.35)
          dPos = Math.maxF 0.032 s.d
          glowStep = 0.00052 / (0.075 + dPos * dPos * 8.0)
          glow' = glow + glowStep
        in
          if s.d < eps then
            { hit: Just { dist: t, pos: p, matId: s.matId }, glow: glow' }
          else
            go (i + 1) (t + s.d * 0.88) glow'
  in
    go 0 tStart 0.0

-- | Fast internal trace through the refracted crystal volume to estimate optical thickness
-- | and back-facet exit point for double-boundary RGB chromatic dispersion.
traceInternalExit :: Params -> SceneRig -> Vec3 -> Vec3 -> { pos :: Vec3, thickness :: Number }
traceInternalExit params rig origin dir =
  let
    go i t =
      if i >= 14 || t > 2.4 then
        { pos: add3 origin (scale3 t dir), thickness: t }
      else
        let
          p = add3 origin (scale3 t dir)
          d = evalCrystalOnly params rig p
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
calcNormal :: Params -> SceneRig -> Vec3 -> Number -> Vec3
calcNormal params rig p e =
  let
    k1 = vec3 1.0 (-1.0) (-1.0)
    k2 = vec3 (-1.0) (-1.0) 1.0
    k3 = vec3 (-1.0) 1.0 (-1.0)
    k4 = vec3 1.0 1.0 1.0
    s1 = scale3 (mapDist params rig (add3 p (scale3 e k1))) k1
    s2 = scale3 (mapDist params rig (add3 p (scale3 e k2))) k2
    s3 = scale3 (mapDist params rig (add3 p (scale3 e k3))) k3
    s4 = scale3 (mapDist params rig (add3 p (scale3 e k4))) k4
  in
    normalize3 (add3 (add3 s1 s2) (add3 s3 s4))

-- | Tetrahedron normal specifically for the crystal volume (used for back-facet exit refraction).
calcCrystalNormal :: Params -> SceneRig -> Vec3 -> Vec3
calcCrystalNormal params rig p =
  let
    e = 0.0022
    k1 = vec3 1.0 (-1.0) (-1.0)
    k2 = vec3 (-1.0) (-1.0) 1.0
    k3 = vec3 (-1.0) 1.0 (-1.0)
    k4 = vec3 1.0 1.0 1.0
    s1 = scale3 (evalCrystalOnly params rig (add3 p (scale3 e k1))) k1
    s2 = scale3 (evalCrystalOnly params rig (add3 p (scale3 e k2))) k2
    s3 = scale3 (evalCrystalOnly params rig (add3 p (scale3 e k3))) k3
    s4 = scale3 (evalCrystalOnly params rig (add3 p (scale3 e k4))) k4
  in
    normalize3 (add3 (add3 s1 s2) (add3 s3 s4))

-- | True physical rainbow dispersion palette (warm top -> cool bottom, ROYGBIV):
-- | 0 Erlang Crimson (#f44b74) | 1 Rust Ember (#ff7a3d)   | 2 JavaScript Gold (#f7df1e)
-- | 3 Scheme Emerald (#34d399) | 4 WGSL Mint (#38f8c4)    | 5 Go Cyan (#29d3f2)
-- | 6 Python Azure (#4ea8ff)   | 7 PHP Violet (#a78bfa)
targetSpectrumColor :: Number -> Vec3
targetSpectrumColor idx =
  if idx < 0.5 then vec3 0.96 0.29 0.45
  else if idx < 1.5 then vec3 1.00 0.48 0.24
  else if idx < 2.5 then vec3 0.97 0.87 0.12
  else if idx < 3.5 then vec3 0.20 0.83 0.60
  else if idx < 4.5 then vec3 0.22 0.97 0.77
  else if idx < 5.5 then vec3 0.16 0.83 0.95
  else if idx < 6.5 then vec3 0.31 0.66 1.00
  else vec3 0.65 0.55 0.98

-- | Smoothly interpolated linear accent color driven by host `params.accent` (zero 1-frame color snap).
activeLinearAccent :: Params -> Vec3
activeLinearAccent params = toLinear params.accent

-- | Saturated cosine spectral interference palette for thin-film iridescence and diamond fire.
spectralFire :: Number -> Vec3
spectralFire phase =
  vec3
    (0.50 + 0.50 * Math.cos (6.28318 * (phase + 0.00)))
    (0.50 + 0.50 * Math.cos (6.28318 * (phase + 0.33)))
    (0.50 + 0.50 * Math.cos (6.28318 * (phase + 0.67)))

-- | High-contrast darkroom jewelry studio environment map for crisp diamond-sapphire reflections.
sampleStudioEnv :: Params -> Vec3 -> Vec3
sampleStudioEnv params dir =
  let
    dx = vec3X dir
    dy = vec3Y dir
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    accentLin = activeLinearAccent params

    -- Deep obsidian-sapphire studio dome creates rich dark mirror planes between facet glints
    domeT = Math.clampF (dy * 0.5 + 0.5) 0.0 1.0
    baseDome = mix3 (vec3 0.0012 0.0028 0.011) (vec3 0.008 0.022 0.072) (safePow domeT 1.35)

    -- Razor-sharp overhead softbox strip for crisp luxury diamond reflections
    strip1Dir = normalize3 (vec3 (-0.40 + mx * 0.36) (0.80 + my * 0.22) 0.44)
    strip1 = safePow (Math.maxF (dot3 dir strip1Dir) 0.0) 72.0 * 1.15
    strip1Core = safePow (Math.maxF (dot3 dir strip1Dir) 0.0) 320.0 * 3.4

    -- Cool ice-sapphire rim fill on upper right back
    strip2Dir = normalize3 (vec3 (0.68 - mx * 0.22) 0.46 (-0.56))
    strip2 = safePow (Math.maxF (dot3 dir strip2Dir) 0.0) 44.0 * 0.78

    -- Incoming pure white PureScript source glint on left horizon
    inDir = normalize3 (vec3 (-0.95) 0.14 0.28)
    inGlow = safePow (Math.maxF (dot3 dir inDir) 0.0) 48.0 * (0.95 + params.pulse * 0.75)

    -- Vivid chromatic prism dispersion band glowing along the right exit horizon
    outDir = normalize3 (vec3 0.90 (-0.06) 0.42)
    outAmt = safePow (Math.maxF (dot3 dir outDir) 0.0) 12.0
    prismBand = toLinear (spectralFire (dy * 1.15 + dx * 0.30 + params.time * 0.08))
    accentBand = mix3 prismBand accentLin (0.62 + 0.22 * params.pulse)
    rightGlow = scale3 (outAmt * (0.95 + params.pulse * 1.05)) accentBand

    -- Tight specular diamond sparkle tracking the cursor
    glintDir = normalize3 (vec3 (mx * 0.66) (0.52 - my * 0.36) 0.72)
    glint = safePow (Math.maxF (dot3 dir glintDir) 0.0) 210.0 * 2.2
  in
    add3
      (add3 baseDome (scale3 (strip1 + strip1Core + inGlow + glint) (vec3 0.93 0.97 1.0)))
      (add3 (scale3 strip2 (vec3 0.24 0.56 1.0)) rightGlow)

-- | Physically-inspired luxury diamond-sapphire optical crystal shading:
-- | Deep sapphire-obsidian body, double-boundary 3-channel RGB chromatic dispersion,
-- | crisp darkroom Fresnel mirror contrast, internal photonic refraction surge synced
-- | to the active target ray, and razor-sharp facet-ridge glints.
shadeCrystal :: Params -> SceneRig -> Vec3 -> Hit -> Vec3
shadeCrystal params rig rd hit =
  let
    t = params.time
    accentLin = activeLinearAccent params
    activeIdx = Math.modF (Math.maxF 0.0 params.targetIdx) 8.0
    activeFrac = activeIdx / 7.0
    selAng = Math.mix 0.54 (-0.58) activeFrac

    n = calcNormal params rig hit.pos 0.0012
    nWide = calcNormal params rig hit.pos 0.017
    -- Sharp facet-ridge curvature highlights every seam between the 16 gem planes
    ridgeRaw = Math.clampF (length3 (sub3 n nWide) * 3.1) 0.0 1.0
    ridge = safePow ridgeRaw 1.25

    viewDir = neg3 rd
    ndotv = Math.clampF (dot3 n viewDir) 0.0 1.0
    -- Diamond Fresnel reflectance (n ~ 2.4 -> F0 ~ 0.16)
    fresnel = 0.14 + 0.86 * safePow (1.0 - ndotv) 3.9

    -- First boundary Snell refraction across 3 chromatic channels (R / G / B IORs)
    refrR1 = refract3 rd n (1.0 / 1.42)
    refrG1 = refract3 rd n (1.0 / 1.56)
    refrB1 = refract3 rd n (1.0 / 1.72)

    -- Trace central ray through crystal interior to back facet
    entryPos = sub3 hit.pos (scale3 0.035 n)
    exit = traceInternalExit params rig entryPos refrG1
    backN = neg3 (calcCrystalNormal params rig exit.pos)

    -- Second boundary exit refraction producing vivid RGB prism separation
    refrR2 = refract3 refrR1 backN 1.42
    refrG2 = refract3 refrG1 backN 1.56
    refrB2 = refract3 refrB1 backN 1.72

    envR = vec3X (sampleStudioEnv params refrR2)
    envG = vec3Y (sampleStudioEnv params refrG2)
    envB = vec3Z (sampleStudioEnv params refrB2)
    dispersedEnv = vec3 envR envG envB

    -- Deep luxury midnight-sapphire Beer-Lambert glass absorption for rich jewel facet depth
    thick = exit.thickness
    absorb = vec3
      (Math.exp (negate (thick * 2.15)))
      (Math.exp (negate (thick * 1.42)))
      (Math.exp (negate (thick * 0.56)))
    transmitted = mul3 dispersedEnv absorb

    -- Internal prismatic caustics and rainbow diamond fire localized to crisp caustic ribbons
    causticPhase = dot3 backN viewDir * 1.65 + thick * 0.72 + t * 0.10
    causticWave = safePow (Math.abs (Math.sin (vec3Y exit.pos * 7.0 + vec3X exit.pos * 5.2 - t * 1.9))) 5.0
    fireCol = mix3 (toLinear (spectralFire causticPhase)) accentLin (0.58 + 0.22 * params.pulse)
    internalFire = scale3 (0.04 + causticWave * 0.42 + params.pulse * 0.24) fireCol

    -- Photonic internal refraction surge:
    -- Enters cool diamond-white on the left facet, catches the selected target's color cleanly
    -- inside the crystal core, and bends toward the selected target's exit angle!
    localPos = sub3 hit.pos (vec3 0.0 rig.bob 0.0)
    lx = vec3X localPos
    ly = vec3Y localPos
    corridorSplit = Math.smoothstep (-0.20) 0.34 lx
    inSlopeY = ly + lx * 0.16
    outSlopeY = ly - lx * Math.sin selAng * 0.72 - Math.mix 0.08 (-0.08) activeFrac * corridorSplit
    corridorD = Math.mix inSlopeY outSlopeY corridorSplit
    corridorMask = Math.exp (negate (corridorD * corridorD * 44.0))

    -- Traveling internal photon packet sweeping left -> right through the crystal core
    surgeEnv = cometParts (lx * 0.85 - t * 1.45) 75.0 3.6
    surgeAmp = 0.28 + surgeEnv.bead * (0.95 + params.pulse * 0.85) + surgeEnv.tail * 0.42 + params.pulse * 0.50
    surgeHue = mix3 (vec3 0.94 0.97 1.0) (mix3 accentLin (vec3 1.0 0.98 0.96) 0.22) corridorSplit
    corridorCol = scale3 (corridorMask * surgeAmp) surgeHue

    -- Concentrated crystalline core spark catching the selected target's hue
    coreDist = length3 localPos
    heartPulse = 0.12 + surgeEnv.bead * 0.28 + params.pulse * 0.36
    heartGlow = Math.exp (negate (coreDist * coreDist * 6.5)) * heartPulse
    heartCol = scale3 heartGlow (mix3 (vec3 0.16 0.44 1.0) accentLin 0.78)

    -- Mirror reflection on the outer diamond facet
    reflDir = reflect3 rd n
    reflCol = sampleStudioEnv params reflDir

    -- Interactive mouse spotlight and razor-sharp studio diamond key highlight
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    keyDir = normalize3 (vec3 (-0.38 + mx * 0.46) (0.78 + my * 0.26) 0.60)
    halfKey = normalize3 (add3 keyDir viewDir)
    specTight = safePow (Math.maxF (dot3 n halfKey) 0.0) 280.0 * 3.4
    specBroad = safePow (Math.maxF (dot3 n halfKey) 0.0) 42.0 * 0.20

    -- Active-target rim fire catching the right exit facets
    rimDir = normalize3 (vec3 0.88 (Math.sin selAng * 0.35) 0.42)
    rimAmt = safePow (Math.maxF (dot3 n rimDir) 0.0) 5.5 * (0.58 + surgeEnv.bead * 0.45 + params.pulse * 0.85)
    rimLight = scale3 rimAmt accentLin

    -- Razor-sharp gleaming edge highlights along every diamond facet seam
    edgeGlow = scale3 (ridge * (0.38 + fresnel * 0.92 + params.pulse * 0.65)) (mix3 (vec3 0.78 0.92 1.0) accentLin 0.48)

    interior = add3 (add3 (scale3 1.25 transmitted) internalFire) (add3 heartCol corridorCol)
    surface = mix3 interior (scale3 1.05 reflCol) fresnel
  in
    add3
      (add3 surface (scale3 (specTight + specBroad) (vec3 0.98 0.99 1.0)))
      (add3 rimLight edgeGlow)

-- | Shared scene-consistent metallic illumination for all 3 armillary rings:
-- | studio reflection, key specular, left white incident beam glint, right 8-ray rainbow bounce,
-- | and front-to-back 3D depth shading.
type RingLight =
  { refl :: Vec3
  , fresnel :: Number
  , specTight :: Number
  , specBrushed :: Number
  , whiteCatch :: Vec3
  , rainbowCatch :: Vec3
  , depthLit :: Number
  , litSide :: Number
  }

evalRingLight :: Params -> Vec3 -> Vec3 -> Vec3 -> Vec3 -> RingLight
evalRingLight params accentLin rd pRel n =
  let
    viewDir = neg3 rd
    ndotv = Math.clampF (dot3 n viewDir) 0.0 1.0
    fresnel = 0.16 + 0.84 * safePow (1.0 - ndotv) 3.4
    refl = sampleStudioEnv params (reflect3 rd n)

    -- Studio key light + interactive mouse sheen
    mx = Math.clampF (vec2X params.mouse) (0.0 - 1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (0.0 - 1.0) 1.0
    keyDir = normalize3 (vec3 (mx * 0.44 - 0.38) (0.80 + my * 0.24) 0.58)
    halfKey = normalize3 (add3 keyDir viewDir)
    ndotlKey = Math.clampF (dot3 n keyDir) 0.0 1.0
    specTight = safePow (Math.maxF (dot3 n halfKey) 0.0) 130.0 * 2.15
    specBrushed = safePow (Math.maxF (dot3 n halfKey) 0.0) 24.0 * 0.48

    -- Catch white PureScript incident beam reflection along the left hemisphere
    inDir = normalize3 (vec3 (0.0 - 0.96) 0.14 0.24)
    halfIn = normalize3 (add3 inDir viewDir)
    leftSide = 1.0 - Math.smoothstep (0.0 - 0.45) 0.40 (vec3X pRel)
    beamWhiteSpec =
      (safePow (Math.maxF (dot3 n halfIn) 0.0) 42.0 * 1.15 + safePow (Math.maxF (dot3 n inDir) 0.0) 2.5 * 0.28)
        * leftSide * (0.85 + params.pulse * 0.55)
    whiteCatch = scale3 beamWhiteSpec (vec3 0.96 0.98 1.0)

    -- Catch 8-ray optical rainbow + active-target chromatic bounce on the right hemisphere
    outDir = normalize3 (vec3 0.92 (0.0 - 0.05) 0.38)
    halfOut = normalize3 (add3 outDir viewDir)
    rightSide = Math.smoothstep (0.0 - 0.35) 0.55 (vec3X pRel)
    rayElev = Math.clampF (0.5 - vec3Y pRel * 0.36) 0.0 1.0
    rainbowLin = toLinear (targetSpectrumColor (rayElev * 7.0))
    bounceHue = mix3 rainbowLin accentLin (0.45 + params.pulse * 0.30)
    rainbowSpec =
      (safePow (Math.maxF (dot3 n halfOut) 0.0) 32.0 * 1.05 + safePow (Math.maxF (dot3 n outDir) 0.0) 2.2 * 0.34)
        * rightSide * (0.90 + params.pulse * 0.70)
    rainbowCatch = scale3 rainbowSpec bounceHue

    -- Strong 3D depth separation: gleaming front arc vs deep obsidian-titanium far shadow behind crystal
    depthLit = Math.mix 0.36 1.08 (Math.smoothstep (0.0 - 1.50) 1.35 (vec3Z pRel))
    litSide = Math.mix 0.26 1.0 (Math.smoothstep (0.0 - 0.15) 0.75 ndotlKey)
  in
    { refl
    , fresnel
    , specTight
    , specBrushed
    , whiteCatch
    , rainbowCatch
    , depthLit
    , litSide
    }

-- | Inner Ring (R=1.18): dark platinum + champagne-gold bevels + 2 diametrically opposite photonic nodes.
shadeInnerRing :: Params -> SceneRig -> Vec3 -> Hit -> Vec3
shadeInnerRing params rig rd hit =
  let
    t = params.time
    accentLin = activeLinearAccent params
    pRel = sub3 hit.pos (vec3 0.0 rig.bob 0.0)
    n = calcNormal params rig hit.pos 0.0014
    qLoc = sub3 (applyBasis rig.ring1 pRel) rig.o1
    qx = vec3X qLoc
    qy = vec3Y qLoc
    qz = vec3Z qLoc
    theta = Math.atan2 qz qx
    dr = length2 (vec2 qx qz) - rig.r1
    absDr = Math.abs dr
    absDy = Math.abs qy
    bevelMask = Math.smoothstep 0.24 0.84 (Math.minF absDr absDy / Math.maxF 0.0008 (Math.maxF absDr absDy))

    lit = evalRingLight params accentLin rd pRel n
    champagneGold = vec3 0.98 0.73 0.29
    darkPlatinum = vec3 0.52 0.58 0.68
    obsidianMetal = vec3 0.014 0.022 0.042
    brightPhoton = mix3 accentLin (vec3 1.0 0.99 0.96) 0.58

    nodeDist = length3 (vec3 (Math.abs qx - rig.r1) qy qz)
    nodeCore = 1.0 - Math.smoothstep 0.015 0.042 nodeDist
    nodeCollar = Math.smoothstep 0.032 0.046 nodeDist * (1.0 - Math.smoothstep 0.046 0.072 nodeDist)
    nodeHalo = Math.exp (0.0 - nodeDist * nodeDist * 115.0)

    -- Etched twin photonic energy arcs gliding smoothly along the recessed inner channel
    centerTrack = 1.0 - Math.smoothstep 0.004 0.014 absDy
    arcSymmetric = safePow (Math.abs (Math.cos theta)) 5.5
    arcSweep = safePow (Math.maxF 0.0 (Math.cos (theta * 2.0 - t * 2.4))) 10.0
    etchedArc = (arcSymmetric * 0.95 + arcSweep * 0.70) * centerTrack * (0.82 + params.pulse * 1.15 + rig.conj * 0.55)

    metalTint = mix3 darkPlatinum champagneGold (0.40 + bevelMask * 0.54 + nodeCollar * 0.65)
    bodyCol = scale3 lit.depthLit (mix3 obsidianMetal (mul3 lit.refl metalTint) (0.48 + 0.48 * lit.fresnel))
    specCol = scale3 ((lit.specTight + lit.specBrushed * 1.15) * lit.depthLit * (0.82 + bevelMask * 0.48)) metalTint
    rimSheen = scale3 (lit.fresnel * 0.26 * lit.depthLit) metalTint
    nodeGlow =
      add3
        (scale3 (nodeCore * (2.95 + params.pulse * 2.20)) brightPhoton)
        (scale3 ((nodeHalo * (1.45 + params.pulse * 1.25) + etchedArc * 1.55) * (0.68 + 0.32 * lit.depthLit)) accentLin)
  in
    add3 (add3 bodyCol (add3 specCol rimSheen)) (add3 (add3 lit.whiteCatch lit.rainbowCatch) nodeGlow)

-- | Middle Ring (R=1.33): counter-rotating precision-engraved 24-tick brass & platinum astrolabe.
shadeMiddleRing :: Params -> SceneRig -> Vec3 -> Hit -> Vec3
shadeMiddleRing params rig rd hit =
  let
    t = params.time
    accentLin = activeLinearAccent params
    pRel = sub3 hit.pos (vec3 0.0 rig.bob 0.0)
    nBase = calcNormal params rig hit.pos 0.0014
    qLoc = sub3 (applyBasis rig.ring2 pRel) rig.o2
    qx = vec3X qLoc
    qy = vec3Y qLoc
    qz = vec3Z qLoc
    theta = Math.atan2 qz qx
    dr = length2 (vec2 qx qz) - rig.r2
    absDr = Math.abs dr
    absDy = Math.abs qy
    bevelMask = Math.smoothstep 0.24 0.84 (Math.minF absDr absDy / Math.maxF 0.0008 (Math.maxF absDr absDy))
    -- Keep chamfered rims continuous unbroken metal while finely engraving the 24 ticks onto the flat faces
    faceMask = 1.0 - bevelMask * 0.78

    -- 24 crisp horological graduation notches + 8 major octant target marks with normal-bumped catchlights
    tWorld = applyBasisT rig.ring2 (normalize3 (vec3 (0.0 - qz) 0.0 qx))
    tickPhase = Math.fract (theta * 3.8197186 + 0.5) - 0.5
    tickDist = Math.abs tickPhase
    tickGroove = 1.0 - Math.smoothstep 0.04 0.13 tickDist
    tickSlope = Math.sin (theta * 24.0) * (1.0 - Math.smoothstep 0.03 0.26 tickDist)
    octPhase = Math.fract (theta * 1.2732395 + 0.5) - 0.5
    octMark = 1.0 - Math.smoothstep 0.04 0.13 (Math.abs octPhase)

    n = normalize3 (add3 nBase (scale3 (tickSlope * 0.30 * faceMask) tWorld))
    lit = evalRingLight params accentLin rd pRel n

    champagneGold = vec3 0.98 0.73 0.29
    darkPlatinum = vec3 0.54 0.60 0.70
    obsidianMetal = vec3 0.022 0.028 0.046

    ax2 = Math.abs qx
    az2 = Math.abs qz
    studDist = length3 (vec3 (Math.maxF ax2 az2 - rig.r2) qy (Math.minF ax2 az2))
    studMask = 1.0 - Math.smoothstep 0.018 0.034 studDist

    -- Refined micro-engraved contrast keeps the ring a continuous luxury milled band (never dashed)
    grooveShade = 1.0 - tickGroove * 0.36 * faceMask * (1.0 - studMask)
    tickCatchlight = Math.abs tickSlope * faceMask * (0.62 + octMark * 0.95) * (0.50 + 0.50 * lit.depthLit)

    -- Subtle vernier sweep illuminating the engraved ticks in champagne-gold & active target hue
    vernier = safePow (Math.maxF 0.0 (Math.cos (theta - t * 0.95))) 10.0
    vernierGlow = scale3 ((vernier * 0.48 + studMask * 0.45 + octMark * 0.28) * (0.65 + params.pulse * 0.90 + rig.conj * 0.48) * lit.depthLit) (mix3 champagneGold accentLin 0.52)

    metalTint = mix3 darkPlatinum champagneGold (0.56 + bevelMask * 0.34 + studMask * 0.40 + octMark * 0.24)
    bodyCol = scale3 (lit.depthLit * grooveShade) (mix3 obsidianMetal (mul3 lit.refl metalTint) (0.46 + 0.48 * lit.fresnel))
    specCol = scale3 ((lit.specTight * 1.18 + lit.specBrushed * 1.10 + tickCatchlight * 0.85) * lit.depthLit * grooveShade) metalTint
    rimSheen = scale3 (lit.fresnel * (0.24 + 0.22 * bevelMask) * lit.depthLit) metalTint
  in
    add3 (add3 bodyCol (add3 specCol rimSheen)) (add3 (add3 lit.whiteCatch lit.rainbowCatch) vernierGlow)

-- | Outer Ring (R=1.47): majestic Hextech champagne-gold/brass specular rims + deep obsidian-titanium shadow.
shadeOuterRing :: Params -> SceneRig -> Vec3 -> Hit -> Vec3
shadeOuterRing params rig rd hit =
  let
    accentLin = activeLinearAccent params
    pRel = sub3 hit.pos (vec3 0.0 rig.bob 0.0)
    nBase = calcNormal params rig hit.pos 0.0014
    qLoc = sub3 (applyBasis rig.ring3 pRel) rig.o3
    qx = vec3X qLoc
    qy = vec3Y qLoc
    qz = vec3Z qLoc
    theta = Math.atan2 qz qx
    dr = length2 (vec2 qx qz) - rig.r3
    absDr = Math.abs dr
    absDy = Math.abs qy
    bevelMask = Math.smoothstep 0.24 0.84 (Math.minF absDr absDy / Math.maxF 0.0008 (Math.maxF absDr absDy))
    faceMask = 1.0 - bevelMask * 0.82

    -- 12 stately astronomical degree engravings with refined brushed-brass catchlights
    tWorld = applyBasisT rig.ring3 (normalize3 (vec3 (0.0 - qz) 0.0 qx))
    tickPhase = Math.fract (theta * 1.9098593 + 0.5) - 0.5
    tickDist = Math.abs tickPhase
    tickGroove = 1.0 - Math.smoothstep 0.04 0.13 tickDist
    tickSlope = Math.sin (theta * 12.0) * (1.0 - Math.smoothstep 0.03 0.26 tickDist)

    n = normalize3 (add3 nBase (scale3 (tickSlope * 0.18 * faceMask) tWorld))
    lit = evalRingLight params accentLin rd pRel n

    champagneGold = vec3 0.98 0.73 0.29
    antiqueBrass = vec3 0.74 0.48 0.15
    brightPhoton = mix3 accentLin (vec3 1.0 0.99 0.96) 0.54

    claspDist = length3 (vec3 qx qy (Math.abs qz - rig.r3))
    claspMask = 1.0 - Math.smoothstep 0.022 0.042 claspDist
    claspCore = 1.0 - Math.smoothstep 0.009 0.019 claspDist

    -- Recessed obsidian-titanium inner track flanked by gleaming brushed champagne-gold bevel rims
    centerChannel = (1.0 - Math.smoothstep 0.004 0.013 absDy) * (1.0 - bevelMask) * (1.0 - claspMask)
    grooveShade = 1.0 - tickGroove * 0.24 * faceMask * (1.0 - claspMask)
    rimGoldAmt = Math.clampF (0.38 + bevelMask * 0.62 + claspMask * 0.60 - centerChannel * 0.48) 0.14 1.0

    metalTint = mix3 (vec3 0.16 0.21 0.34) (mix3 antiqueBrass champagneGold (0.46 + 0.54 * lit.litSide)) rimGoldAmt
    darkShadowBase = mix3 (vec3 0.007 0.011 0.024) (vec3 0.038 0.025 0.010) (rimGoldAmt * lit.litSide)

    bodyCol = scale3 (lit.depthLit * grooveShade) (mix3 darkShadowBase (mul3 lit.refl metalTint) (0.36 + 0.58 * lit.fresnel * (0.48 + 0.52 * lit.litSide)))
    goldSpec = scale3 ((lit.specTight * 1.38 + lit.specBrushed * 1.08) * lit.depthLit * (0.48 + 0.52 * lit.litSide) * grooveShade) (mix3 champagneGold (vec3 1.0 0.95 0.80) (bevelMask * 0.45))

    -- Warm champagne-gold Fresnel rim catchlight on lit side + jewel rivet on the 2 gimbal clasps
    goldRim = scale3 (lit.fresnel * (0.24 + 0.62 * lit.litSide) * (0.58 + bevelMask * 0.42) * lit.depthLit) champagneGold
    claspGlow = scale3 (claspCore * (1.15 + params.pulse * 1.45 + rig.conj * 0.55) * (0.58 + 0.42 * lit.depthLit)) (mix3 champagneGold brightPhoton 0.65)
  in
    add3 (add3 bodyCol (add3 goldSpec goldRim)) (add3 (add3 (scale3 1.18 lit.whiteCatch) (scale3 1.35 lit.rainbowCatch)) claspGlow)

-- | Dispatch armillary ring shading by material id (single branch, zero dictionary lifting).
shadeOrbitalRing :: Params -> SceneRig -> Vec3 -> Hit -> Vec3
shadeOrbitalRing params rig rd hit = case hit.matId of
  2 -> shadeInnerRing params rig rd hit
  3 -> shadeMiddleRing params rig rd hit
  _ -> shadeOuterRing params rig rd hit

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
    accentLin = activeLinearAccent params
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
    prismFalloff = Math.exp (negate (prismDist * prismDist * 3.0))

    -- Interactive cursor light glancing directly under the pointer across obsidian facets
    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0 * 0.5 * params.aspect
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0 * 0.5
    toMouse = vec2 (mx - vec2X screenP) (my - vec2Y screenP)
    mouseDist = length2 toMouse
    mouseDir = normalize3 (vec3 (vec2X toMouse) (vec2Y toMouse) 0.40)
    mouseSpec = safePow (Math.maxF (dot3 fNorm mouseDir) 0.0) 14.0 * Math.exp (negate (mouseDist * mouseDist * 4.5)) * 0.048

    -- Smooth optical luminance swell across the cavern ridges during target switch pulse
    pulseAura = Math.exp (negate (prismDist * prismDist * 4.2)) * params.pulse

    -- Deep calm obsidian base calibrated to harmonize with #080b14
    toneVar = vec2X r2.id
    obsidianBase = mix3 (vec3 0.0014 0.0024 0.0068) (vec3 0.0034 0.0054 0.0135) toneVar
    facetLit = scale3 (prismNdotL * prismFalloff * (0.022 + params.pulse * 0.034)) (mix3 (vec3 0.14 0.36 0.95) accentLin 0.68)
    ridgeGlow = scale3 (ridgeLine * (prismFalloff * 0.016 + pulseAura * 0.085 + mouseSpec * 0.35)) (mix3 (vec3 0.32 0.62 1.0) accentLin 0.72)
    mouseGlow = scale3 mouseSpec (mix3 (vec3 0.55 0.78 1.0) accentLin 0.45)

    -- Atmospheric deep sapphire and accent nebula aura behind the prism
    nebula = scale3 (Math.exp (negate (prismDist * prismDist * 3.8)) * (0.020 + params.pulse * 0.028)) (mix3 (vec3 0.06 0.18 0.55) accentLin 0.56)
    nebulaCore = scale3 (Math.exp (negate (prismDist * prismDist * 14.0)) * (0.032 + params.pulse * 0.046)) (mix3 (vec3 0.28 0.58 1.0) accentLin 0.65)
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
    scale3 (spark * twinkle * gate * 0.15) moteCol

-- | Sleek pure white incident beam entering from left with white photon pulses streaming INTO the crystal.
-- | On desktop viewports (`wide`), attenuates to a delicate whisper-thin atmospheric trace across the
-- | left headline column and smoothly energizes into full diamond intensity and photon beads in the
-- | open gap immediately before the armillary crystal (`inAlong` ~ 0.12..0.38).
evalIncidentBeam :: Params -> Vec2 -> Number -> Vec3
evalIncidentBeam params relP wide =
  let
    bx = vec2X relP
    by = vec2Y relP
    t = params.time
    inCos = 0.98545
    inSin = 0.16997
    inAlong = negate (bx * inCos - (by - 0.01) * inSin)
    inPerp = Math.abs (bx * inSin + (by - 0.01) * inCos)

    -- Ultra-smooth C2 energize envelope: calm behind left typography (inAlong >= 0.40),
    -- building cleanly through the open gap (0.38 -> 0.20) into full diamond strike at the crystal facet.
    gapRaw = 1.0 - Math.smoothstep 0.20 0.40 inAlong
    gapRamp = gapRaw * gapRaw * (3.0 - 2.0 * gapRaw)
    gapPhotons = 1.0 - Math.smoothstep 0.20 0.37 inAlong

    -- Desktop envelopes: whisper-thin ethereal trace behind headline, zero white fog or photon blasts on text.
    coreEnv = Math.mix 1.0 (0.036 + 0.964 * gapRamp) wide
    sheathEnv = Math.mix 1.0 (0.025 + 0.975 * gapRamp) wide
    photonEnv = Math.mix 1.0 (gapPhotons * gapPhotons) wide
    coreTint = mix3 (vec3 0.58 0.78 1.0) (vec3 1.0 0.99 1.0) (Math.mix 1.0 gapRaw wide)

    -- Longitudinal beam bounds: crisp entry into crystal facet and soft atmospheric fade toward far left.
    enterMask = Math.smoothstep (-0.01) 0.12 inAlong
    farFade = 1.0 - Math.smoothstep 0.40 (Math.mix 0.86 1.18 wide) inAlong
    inMask = enterMask * farFade

    -- Finer hairline profile over the left typography, expanding cleanly as the beam condenses into the prism.
    coreTight = Math.mix 24000.0 15800.0 (Math.mix 1.0 gapRaw wide)
    inCore = Math.exp (negate (inPerp * inPerp * coreTight)) * 0.92 * coreEnv
    inSheath = Math.exp (negate (inPerp * inPerp * 1050.0)) * 0.088 * sheathEnv

    -- Two staggered white photon packet streams gliding inward across the open gap into the crystal.
    inPkt1 = cometParts (inAlong * 3.5 + t * 1.02) 230.0 5.2
    inPkt2 = cometParts (inAlong * 5.8 + t * 1.64 + 0.48) 290.0 6.2
    inBeadSpot = Math.exp (negate (inPerp * inPerp * 5400.0))
    inTailSpot = Math.exp (negate (inPerp * inPerp * 10800.0))
    inPhotonEnergy =
      ( inBeadSpot * (inPkt1.bead * 1.15 + inPkt2.bead * 0.66)
          + inTailSpot * (inPkt1.tail * 0.46 + inPkt2.tail * 0.26)
      ) * photonEnv

    inPulse = 1.0 + params.pulse * 0.44 * Math.mix 1.0 gapRaw wide
    whiteBase = add3 (scale3 inCore coreTint) (scale3 inSheath (vec3 0.56 0.78 1.0))
    whitePhotons = scale3 inPhotonEnergy (vec3 1.0 0.99 1.0)
  in
    scale3 (inMask * inPulse) (add3 whiteBase whitePhotons)

-- | Vivid photonic energy packets (glowing beads + crisp comet tails + micro-sparkle harmonics)
-- | traveling smoothly outward along the selected active target ray.
evalActivePhotons :: Params -> Number -> Number -> Number -> Number -> Number -> Number -> Number -> Vec3 -> Vec3
evalActivePhotons params fi along perp perpSigned wHot wActiveCore actCore beamCol =
  let
    t = params.time
    pHot = perp / wHot
    hotFilament = Math.exp (negate (pHot * pHot * 2.2))

    -- Two interleaved outward photon streams with pure time-monotonic forward propagation
    pkt1 = cometParts (along * 4.4 - t * 1.72) 220.0 4.8
    pkt2 = cometParts (along * 7.6 - t * 2.95 + 0.41) 300.0 5.8

    pOrb = perp / (wHot * 2.45)
    orbSpot = Math.exp (negate (pOrb * pOrb * 1.35))
    pOrbHalo = perp / (wActiveCore * 2.4)
    orbHalo = Math.exp (negate (pOrbHalo * pOrbHalo * 1.2))

    beadCoreSum = pkt1.bead * 1.55 + pkt2.bead * 1.05
    tailSum = pkt1.tail * 0.95 + pkt2.tail * 0.58

    -- Micro-sparkle harmonics dancing tightly along the active ray axis
    sparkOsc =
      Math.sin (along * 54.0 - t * 9.8)
        * Math.cos (along * 31.0 - t * 5.6 + fi * 1.9)
    sparkPeak = safePow (Math.maxF 0.0 sparkOsc) 4.0
    sparkOff = Math.sin (along * 38.0 - t * 6.4) * wActiveCore * 0.65
    pSpark = Math.abs (perpSigned - sparkOff) / (wHot * 1.45)
    sparkMask = Math.exp (negate (pSpark * pSpark * 2.0)) * sparkPeak

    photonicBoost = 1.0 + params.pulse * 0.72
    beadColor = mix3 beamCol (vec3 1.0 0.99 0.99) 0.78
    sparkColor = mix3 beamCol (vec3 1.0 0.99 0.98) 0.72
  in
    add3
      (scale3 (orbSpot * beadCoreSum * 1.35 * photonicBoost) beadColor)
      (add3
        (scale3 ((orbHalo * beadCoreSum * 0.65 + (actCore * 0.85 + hotFilament * 0.55) * tailSum) * photonicBoost) beamCol)
        (scale3 (sparkMask * 1.45 * photonicBoost) sparkColor))

-- | Evaluate a single spectral dispersion ray (index 0 = top crimson -> index 7 = bottom violet).
evalDispersionRay :: Params -> Vec2 -> Vec3 -> Number -> Number -> Number -> Vec3
evalDispersionRay params relP accentLin activeIdx fanSpread fi =
  let
    bx = vec2X relP
    by = vec2Y relP
    t = params.time
    frac = fi / 7.0
    -- Even warm-to-cool angular fan: Index 0 top (+0.54 rad) -> Index 7 bottom (-0.58 rad)
    ang = Math.mix (0.54 * fanSpread) (-0.58 * fanSpread) frac
    ca = Math.cos ang
    sa = Math.sin ang

    -- Stagger exit positions cleanly along the crystal's right facet so rays stay distinct from birth
    exitX = 0.066 - Math.abs (frac - 0.5) * 0.020
    exitY = Math.mix 0.041 (-0.041) frac
    rx = bx - exitX
    ry = by - exitY
    along = rx * ca + ry * sa
    perpSigned = negate rx * sa + ry * ca
    perp = Math.abs perpSigned
    alongPos = Math.maxF 0.0 along

    -- Sharp selection weight for active ray + gentle sympathetic neighbor shimmer weight
    diff = Math.abs (fi - activeIdx)
    actW = Math.exp (negate (diff * diff * 18.0))
    neighborW = Math.exp (negate (diff * diff * 0.85)) * (1.0 - actW)

    -- Beam widths: sleek inactive rays vs tighter white-hot core + rich wide bloom on active ray
    wInactive = 0.0036 + alongPos * 0.016
    wHot = 0.0022 + alongPos * 0.0072
    wActiveCore = 0.0052 + alongPos * 0.022
    wActiveBloom = 0.018 + alongPos * 0.068

    pInact = perp / wInactive
    inactCore = Math.exp (negate (pInact * pInact * 1.9))
    pInactSheath = perp / (wInactive * 2.8)
    inactSheath = Math.exp (negate (pInactSheath * pInactSheath)) * 0.24

    pHot = perp / wHot
    hotFilament = Math.exp (negate (pHot * pHot * 2.2))

    pAct = perp / wActiveCore
    actCore = Math.exp (negate (pAct * pAct * 1.5))

    pBloom = perp / wActiveBloom
    actBloom = Math.exp (negate (pBloom * pBloom * 1.15))

    emerge = Math.smoothstep 0.015 0.11 along
    inactMask = emerge * Math.exp (negate (alongPos * 0.72))
    actMask = emerge * Math.exp (negate (alongPos * 0.34))

    -- Exact physical rainbow color (linearized for deep jewel saturation through ACES)
    baseCol = toLinear (targetSpectrumColor fi)
    beamCol = mix3 baseCol accentLin (actW * 0.30)
    hotTint = mix3 beamCol (vec3 1.0 0.99 0.98) 0.70

    -- Refined translucent inactive rainbow ray (~0.32x) with gentle sympathetic photonic shimmer
    subPkt = cometParts (along * 3.4 - t * (0.95 + frac * 0.30) + fi * 0.39) 130.0 4.6
    subShimmer = 1.0 + (subPkt.bead * 0.36 + subPkt.tail * 0.18) * (0.35 + neighborW * 1.35)
    inactContrib =
      scale3
        ((1.0 - actW) * inactMask * subShimmer * (0.32 + neighborW * 0.08))
        (scale3 (inactCore * 0.96 + inactSheath) baseCol)

    -- Dramatically dominant selected active ray with white-hot core, wide bloom, and forward photonic surge
    surgeWave = cometParts (along * 1.45 - t * 1.35) 26.0 3.2
    crest = (surgeWave.bead * 0.85 + surgeWave.tail * 0.45) * params.pulse
    actBasePower = 1.0 + params.pulse * 0.58 + crest * 1.35
    actRayBody =
      add3
        (scale3 ((actCore * 1.18 + actBloom * 0.42) * actBasePower) beamCol)
        (scale3 (hotFilament * (0.85 + params.pulse * 0.55 + crest * 1.20)) hotTint)
    photonicPackets = evalActivePhotons params fi along perp perpSigned wHot wActiveCore actCore beamCol
    actContrib = scale3 (actW * actMask) (add3 actRayBody photonicPackets)
  in
    add3 inactContrib actContrib

-- | Volumetric PureScript Optical Prism Beams with Photonic Circulation:
-- | Left side: sleek pure white incident beam with luminous photon pulses streaming INTO the crystal.
-- | Right side: 8 physical ROYGBIV warm-to-cool dispersion rays (Erlang top -> PHP bottom).
evalOpticalBeams :: Params -> Vec2 -> Number -> Vec3
evalOpticalBeams params relP wide =
  let
    bx = vec2X relP
    by = vec2Y relP
    t = params.time
    accentLin = activeLinearAccent params

    whiteBeam = evalIncidentBeam params relP wide

    activeIdx = Math.modF (Math.maxF 0.0 params.targetIdx) 8.0
    fanSpread = case params.mode of
      ClassicPrism -> 1.0
      DispersionWave -> 1.18 + 0.06 * Math.sin (t * 1.6)
      LatticeForge -> 0.88

    goBeam i acc =
      if i >= 8 then
        acc
      else
        let
          contrib = evalDispersionRay params relP accentLin activeIdx fanSpread (Int.toNumber i)
        in
          goBeam (i + 1) (add3 acc contrib)

    spectralFan = goBeam 0 (vec3 0.0 0.0 0.0)

    -- Vivid chromatic exit caustic flash anchored on the active target's exit facet point
    activeFrac = activeIdx / 7.0
    activeExitX = 0.106 - Math.abs (activeFrac - 0.5) * 0.017
    activeExitY = Math.mix 0.041 (-0.041) activeFrac
    exitSparkD = length2 (vec2 (bx - activeExitX) (by - activeExitY))
    exitPulse = 0.16 + 0.07 * Math.sin (t * 4.2) + params.pulse * 0.42
    exitSpark = scale3 (Math.exp (negate (exitSparkD * exitSparkD * 68.0)) * exitPulse) (mix3 accentLin (vec3 1.0 0.99 0.97) 0.45)
  in
    add3 (add3 whiteBeam spectralFan) exitSpark

-- | Ultra-delicate analytic protective-sphere shell contained cleanly inside the outer armillary ring:
-- | keeps the 16-facet diamond crystal 100% razor-clear and avoids any sharp soap-bubble outline via
-- | a smooth grazing feather (`smoothstep 0.0 0.24 ndv`), while breathing softly along the 3 tumbling
-- | ring planes during orbital conjunction crossings and target switches.
evalProtectiveField :: Params -> SceneRig -> Vec3 -> Vec3 -> Vec3 -> Number -> Vec3
evalProtectiveField params rig accentLin ro rd maxDist =
  let
    center = vec3 0.0 rig.bob 0.0
    oc = sub3 ro center
    -- Flush with the outer armillary ring so the rings contain the protective sphere cleanly
    rField = rig.r3 - 0.012
    bF = dot3 oc rd
    cF = dot3 oc oc - rField * rField
    discF = bF * bF - cF
  in
    if discF <= 0.0 then
      vec3 0.0 0.0 0.0
    else
      let
        tF = negate bF - Math.sqrt (Math.maxF 0.0 discF)
      in
        if tF <= 0.1 || tF >= maxDist then
          vec3 0.0 0.0 0.0
        else
          let
            pF = sub3 (add3 ro (scale3 tF rd)) center
            nF = scale3 (1.0 / rField) pF
            ndv = Math.clampF (Math.abs (dot3 nF rd)) 0.0 1.0
            -- Feathered grazing Fresnel halo: 0 over the crystal core, soft whisper near r3, 0 at silhouette (no hard bubble edge!)
            edgeFeather = Math.smoothstep 0.0 0.24 ndv
            rim = safePow (1.0 - ndv) 3.8 * edgeFeather
            -- Delicate great-circle energy trails clinging to the 3 tumbling ring planes on the sphere
            d1 = dot3 rig.ring1.ry pF
            d2 = dot3 rig.ring2.ry pF
            d3 = dot3 rig.ring3.ry pF
            w1 = Math.exp (negate (d1 * d1 * 72.0))
            w2 = Math.exp (negate (d2 * d2 * 72.0))
            w3 = Math.exp (negate (d3 * d3 * 72.0))
            ringWake = Math.minF 1.15 (w1 * 0.50 + w2 * 0.42 + w3 * 0.36) * safePow (1.0 - ndv) 1.5 * edgeFeather
            -- Subtle harmonic shimmer modulated smoothly by conjunction crossings and target pulse
            wave = 0.82 + 0.18 * Math.sin (vec3Y pF * 8.5 + vec3X pF * 4.8 - params.time * 2.1)
            revive = 0.58 + rig.conj * 0.72 + params.pulse * 0.90
            champagneGold = vec3 0.96 0.74 0.34
            rimHue = mix3 champagneGold accentLin (0.44 + params.pulse * 0.30)
            wakeHue = mix3 accentLin champagneGold (0.38 + rig.conj * 0.24)
            rimCol = scale3 (rim * (0.048 + rig.conj * 0.072 + params.pulse * 0.105) * wave) rimHue
            wakeCol = scale3 (ringWake * 0.042 * revive) wakeHue
          in
            add3 rimCol wakeCol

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
    accentLin = activeLinearAccent params

    -- Aspect-corrected Y-up viewport coordinates: height = 1.0, width = aspect
    sx = (u - 0.5) * aspect
    sy = 0.5 - v
    screenP = vec2 sx sy

    -- Responsive framing: right-of-center on desktop with generous runway for all 3 rings and 8 rainbow rays
    wide = Math.smoothstep 0.88 1.38 aspect
    cx = Math.minF 0.42 (aspect * 0.244) * wide
    cy = Math.mix 0.15 0.01 wide
    prismCenter = vec2 cx cy
    relP = vec2 (sx - cx) (sy - cy)

    -- 1. Deep obsidian faceted mineral cavern backdrop and twinkling bokeh motes
    cavern = mineralCavern params screenP prismCenter
    motes1 = starDustLayer 12.0 0.035 screenP accentLin t
    motes2 = starDustLayer 21.0 0.022 (vec2 (sx + 1.3) (sy - 0.7)) accentLin t
    moteAura = 0.20 + 0.80 * Math.exp (negate (dot2 relP relP * 2.5))
    backdrop = add3 cavern (scale3 moteAura (add3 motes1 (scale3 0.65 motes2)))

    -- 2. Incident white beam and 8-channel ROYGBIV photonic dispersion rays
    beams = evalOpticalBeams params relP wide

    -- 3. Tilt-shift 3D camera centered on the optical prism for zero perspective distortion
    zoom = Math.mix 1.30 1.0 wide
    px = vec2X relP * 2.0 * zoom
    py = vec2Y relP * 2.0 * zoom

    mx = Math.clampF (vec2X params.mouse) (-1.0) 1.0
    my = Math.clampF (vec2Y params.mouse) (-1.0) 1.0
    camYaw = mx * 0.26 + Math.sin (t * 0.24) * 0.055
    camPitch = my * 0.16 + 0.13 + Math.cos (t * 0.19) * 0.028
    camDist = 5.38
    ro = rotY camYaw (rotX camPitch (vec3 0.0 0.0 camDist))

    fwd = normalize3 (neg3 ro)
    right = normalize3 (cross3 fwd (vec3 0.0 1.0 0.0))
    up = cross3 right fwd
    rd = normalize3 (add3 (add3 (scale3 px right) (scale3 py up)) (scale3 2.18 fwd))

    -- Fast analytic bounding-sphere early-out (R = 2.00) so ~72% of viewport skips raymarching.
    -- Outer armillary ring max radius is 1.47 + 0.03 + bob 0.055 = 1.555 < 2.00.
    bDot = dot3 ro rd
    cSph = dot3 ro ro - 4.00
    disc = bDot * bDot - cSph

    sceneLinear =
      if disc < 0.0 then
        add3 backdrop beams
      else
        let
          sqrtDisc = Math.sqrt (Math.maxF 0.0 disc)
          tEnter = Math.maxF 0.1 (negate bDot - sqrtDisc)
          tLeave = Math.minF 9.0 (negate bDot + sqrtDisc)
          rig = makeSceneRig params
          march = raymarchBounded params rig ro rd tEnter tLeave 56
          auraCol = scale3 (march.glow * (0.12 + params.pulse * 0.16 + rig.conj * 0.06)) (mix3 (vec3 0.22 0.56 1.0) accentLin 0.62)
        in
          case march.hit of
            Nothing ->
              let
                fieldCol = evalProtectiveField params rig accentLin ro rd tLeave
              in
                add3 (add3 (add3 backdrop beams) auraCol) fieldCol
            Just hit ->
              let
                shaded =
                  if hit.matId == 1 then
                    shadeCrystal params rig rd hit
                  else
                    shadeOrbitalRing params rig rd hit
                -- Subtle volumetric scatter wrap so beams kiss the crystal and armillary edges cleanly
                beamWrap = scale3 0.13 beams
                -- Delicate front-shell ring wake only if the protective shell lies strictly in front of hit
                fieldCol = evalProtectiveField params rig accentLin ro rd hit.dist
              in
                add3 (add3 (add3 shaded beamWrap) (scale3 0.14 auraCol)) fieldCol

    -- 4. Left-half obsidian contrast veil for razor-crisp Hero typography readability
    leftVeil = 1.0 - wide * 0.66 * (1.0 - Math.smoothstep 0.10 0.54 u)
    -- Mobile bottom contrast veil behind stacked hero text
    mobileVeil = 1.0 - (1.0 - wide) * 0.56 * Math.smoothstep 0.40 0.78 v
    -- Soft cinematic edge vignette
    vig = 1.0 - ((u - 0.5) * (u - 0.5) * 0.30 + (v - 0.5) * (v - 0.5) * 0.38)
    exposed = scale3 (Math.clampF (leftVeil * mobileVeil * vig) 0.22 1.04) sceneLinear

    -- 5. ACES filmic tone map + seamless dissolve into page background #080b14 at bottom edge
    srgb = toneMap exposed
    pageBg = vec3 0.0314 0.0431 0.0784
    bottomFade = Math.smoothstep 0.87 1.0 v
    finalCol = mix3 srgb pageBg bottomFade
  in
    vec4 (vec3X finalCol) (vec3Y finalCol) (vec3Z finalCol) 1.0
