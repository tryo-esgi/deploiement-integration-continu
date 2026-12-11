/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Passée au build (docker build --build-arg APP_VERSION=...), « dev » si absente.
  readonly VITE_APP_VERSION?: string
}
