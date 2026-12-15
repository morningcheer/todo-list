import type { Ambience } from '../../domain/types';
import { copy } from '../i18n/zh-CN';
import { deskReservations } from './desk-surface';

export default function DeskDetails({
  ambience,
  onEnter,
}: {
  ambience: Ambience;
  onEnter: () => void;
}) {
  return (
    <>
      <div className="desk-ambience" data-motifs={ambience.motifs.join(' ')} aria-hidden="true" />
      <button
        type="button"
        className="desk-curator"
        style={deskReservations.curator}
        aria-label={copy.museum.entrance}
        title={copy.curator.name + ' · ' + copy.curator.title}
        onClick={onEnter}
      >
        <span>{copy.museum.entranceShort}</span>
      </button>
      {ambience.ornament && (
        <div
          className="desk-ornament"
          aria-hidden="true"
          style={{
            ...deskReservations.ornament,
            backgroundImage: `url('/workbench/${ambience.ornament}.svg')`,
          }}
        />
      )}
    </>
  );
}
