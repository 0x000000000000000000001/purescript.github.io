-- | Lightweight multi-tier placement DSL for the PureScript Playground
-- | (models Octopurs's typed runtime placement & Tauri 2 --lib boundary).
module Octo
  ( Browser
  , Server
  , Rust
  , Go
  , JS
  , PHP
  , Erlang
  , Python
  , On(..)
  , call
  , liftEffect
  , runMain
  ) where

import Prelude

import Effect (Effect)

data Browser
data Server
data Rust
data Go
data JS
data PHP
data Erlang
data Python

newtype On (t :: Type) a = On (Effect a)

instance Functor (On t) where
  map f (On eff) = On (map f eff)

instance Apply (On t) where
  apply (On f) (On a) = On (apply f a)

instance Applicative (On t) where
  pure a = On (pure a)

instance Bind (On t) where
  bind (On eff) k = On (bind eff (\a -> case k a of On eff2 -> eff2))

instance Monad (On t)

call :: forall @to from a. On to a -> On from a
call (On eff) = On eff

liftEffect :: forall t a. Effect a -> On t a
liftEffect = On

runMain :: forall @t. On t Unit -> Effect Unit
runMain (On eff) = eff

