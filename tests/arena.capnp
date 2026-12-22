using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [(name = "game", worker = (
    compatibilityDate = "2026-10-01",
    modules = [(name = "edge.mjs", esModule = embed "arena-edge.mjs"),
               (name = "arena.mjs", esModule = embed "../arena-build/arena.mjs")],
    bindings = [(name = "ROOM", durableObjectNamespace = (className = "Crucible"))],
    durableObjectNamespaces = [(className = "Crucible", uniqueKey = "riftburnlocal", enableSql = true)],
    durableObjectStorage = (localDisk = "storage")
  )), (name = "storage", disk = (writable = true))],
  sockets = [(name = "http", address = "127.0.0.1:0", http = (), service = "game")]
);
