import { useEffect, useState, type CSSProperties } from 'react';
import { deriveAmbience } from '../game/ambient';
import { systemClock, type Clock } from '../game/clock';
import type { WorkbenchStore } from '../game/workbench';
import { openWorkbench } from '../storage/open-workbench';
import { useLocalDate } from './useLocalDate';
import { copy } from './i18n/zh-CN';
import WorkbenchScene from './scenes/WorkbenchScene';

type WorkspaceState =
  { state: 'loading' } | { state: 'unavailable' } | { state: 'ready'; store: WorkbenchStore };

export default function App({ clock = systemClock }: { clock?: Clock }) {
  const { today, refreshDate } = useLocalDate(clock);
  const ambience = deriveAmbience(today, 'zh-CN', { seasonalTheme: true });
  const { palette } = ambience;
  const ambientStyle = {
    '--desk-edge-tint': palette.deskEdgeTint,
    '--desk-motif-primary': palette.motifPrimary,
    '--desk-motif-secondary': palette.motifSecondary,
    '--desk-motif-detail': palette.motifDetail,
  } as CSSProperties;
  const [workspace, setWorkspace] = useState<WorkspaceState>({ state: 'loading' });

  useEffect(() => {
    let active = true;
    void openWorkbench(clock, copy.workbench.seed).then(
      (store) => {
        if (active) setWorkspace({ state: 'ready', store });
      },
      () => {
        if (active) setWorkspace({ state: 'unavailable' });
      },
    );
    return () => {
      active = false;
    };
  }, [clock]);

  return (
    <main className="shell" data-season={ambience.season} style={ambientStyle}>
      {workspace.state !== 'ready' && <h1 className="shell__title">{copy.app.title}</h1>}
      {workspace.state === 'ready' && (
        <WorkbenchScene
          store={workspace.store}
          today={today}
          refreshDate={refreshDate}
          ambience={ambience}
        />
      )}
      {workspace.state === 'loading' && <p role="status">{copy.workbench.loading}</p>}
      {workspace.state === 'unavailable' && <p role="alert">{copy.workbench.loadError}</p>}
    </main>
  );
}
