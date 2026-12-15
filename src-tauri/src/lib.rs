//! Rust is an adapter layer, not the application (ADR-0002). If a function here contains business
//! logic, it belongs in `src/game/` instead.

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Manager, RunEvent, WindowEvent,
};
use tauri_plugin_sql::{Migration, MigrationKind};

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct DesktopCopy {
    open_workbench: String,
    quit: String,
}

#[derive(Default)]
struct QuitRequested(AtomicBool);

fn show_workbench(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let workbench_migration = Migration {
        version: 1,
        description: "create workbench",
        sql: include_str!("../../src/storage/migrations/0001-workbench.sql"),
        kind: MigrationKind::Up,
    };
    let desk_placement = Migration {
        version: 2,
        description: "create desk placements",
        sql: include_str!("../../src/storage/migrations/0002-desk-placement.sql"),
        kind: MigrationKind::Up,
    };
    let categories_migration = Migration {
        version: 3,
        description: "protect referenced categories",
        sql: include_str!("../../src/storage/migrations/0003-categories.sql"),
        kind: MigrationKind::Up,
    };
    let reserve_desk_slots = Migration {
        version: 4,
        description: "reserve desk slots for available tasks",
        sql: include_str!("../../src/storage/migrations/0004-reserve-desk-slots.sql"),
        kind: MigrationKind::Up,
    };
    let retire_categories = Migration {
        version: 5,
        description: "retain archive classifications when retiring a category",
        sql: include_str!("../../src/storage/migrations/0005-retire-categories.sql"),
        kind: MigrationKind::Up,
    };
    tauri::Builder::default()
        .manage(QuitRequested::default())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    "sqlite:museum.db",
                    vec![
                        workbench_migration,
                        desk_placement,
                        categories_migration,
                        reserve_desk_slots,
                        retire_categories,
                    ],
                )
                .build(),
        )
        .setup(|app| {
            let copy: DesktopCopy =
                serde_json::from_str(include_str!("../../src/ui/i18n/zh-CN.desktop.json"))?;
            let open = MenuItem::with_id(app, "open", copy.open_workbench, true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", copy.quit, true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;
            let mut tray = TrayIconBuilder::with_id("museum").menu(&menu);
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.on_menu_event(|app, event| match event.id().as_ref() {
                "open" => show_workbench(app),
                "quit" => {
                    app.state::<QuitRequested>()
                        .0
                        .store(true, Ordering::Relaxed);
                    app.exit(0);
                }
                _ => {}
            })
            .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Museum")
        .run(|app, event| match event {
            RunEvent::ExitRequested { api, .. } => {
                if !app.state::<QuitRequested>().0.load(Ordering::Relaxed) {
                    api.prevent_exit();
                }
            }
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => show_workbench(app),
            _ => {}
        });
}
