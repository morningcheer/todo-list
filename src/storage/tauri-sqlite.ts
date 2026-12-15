import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import Database from '@tauri-apps/plugin-sql';
import { createSqliteWorkbenchData } from './sqlite-workbench';
import type { WorkbenchData } from '../game/workbench';

let connection: Promise<WorkbenchData> | undefined;

export function openTauriWorkbenchData(): Promise<WorkbenchData> {
  if (getCurrentWebviewWindow().label !== 'main') {
    return Promise.reject(new Error('Only the main window owns workbench data'));
  }
  connection ??= Database.load('sqlite:museum.db')
    .then((database) =>
      createSqliteWorkbenchData({
        all: <T>(sql: string, params: readonly unknown[] = []) =>
          database.select<T[]>(sql, [...params]),
        run: async (sql, params = []) => {
          await database.execute(sql, [...params]);
        },
      }),
    )
    .catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  return connection;
}
