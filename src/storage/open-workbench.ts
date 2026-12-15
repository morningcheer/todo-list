import type { Clock } from '../game/clock';
import {
  createWorkbenchStore,
  type InitialCategoryNames,
  type WorkbenchStore,
} from '../game/workbench';
import { isTauri } from '../platform';
import { createBrowserWorkbenchData } from './browser-workbench';

let desktopWorkspace: Promise<WorkbenchStore> | undefined;

export async function openWorkbench(clock: Clock, names: InitialCategoryNames) {
  if (!isTauri()) {
    return createWorkbenchStore(createBrowserWorkbenchData(window.localStorage), clock, names);
  }

  desktopWorkspace ??= import('./tauri-sqlite')
    .then(({ openTauriWorkbenchData }) => openTauriWorkbenchData())
    .then((data) => createWorkbenchStore(data, clock, names))
    .catch((error: unknown) => {
      desktopWorkspace = undefined;
      throw error;
    });
  return desktopWorkspace;
}
