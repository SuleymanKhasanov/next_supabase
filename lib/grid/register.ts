import { ModuleRegistry, InfiniteRowModelModule, ClientSideRowModelModule, ValidationModule } from "ag-grid-community";

let registered = false;

export function registerAgGridModules() {
  if (registered) return;
  ModuleRegistry.registerModules([
    InfiniteRowModelModule,
    ClientSideRowModelModule,
    ...(process.env.NODE_ENV !== "production" ? [ValidationModule] : []),
  ]);
  registered = true;
}
