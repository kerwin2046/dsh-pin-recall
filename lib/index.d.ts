/**
 * Pin tool results or assistant replies, then recall them into the next model
 * turn. Phase A is command-only; Web card actions land in a later client half.
 * @module dsh-pin-recall
 */
import type { Context } from '@deepseek-ai/cordis';
import type { Session } from '@deepseek-ai/dsh-session';
export declare const name = "dsh-pin-recall";
export declare const inject: string[];
declare module '@deepseek-ai/dsh-session/types' {
    interface SessionEventMap {
        /**
         * Creates or replaces one named pin in this session.
         * @mode emit
         * @param data - pin identity, preview title, body, and optional source seq.
         */
        'pin/set': PinSetData;
        /**
         * Removes one pin. Absent pins are no-ops when folding.
         * @mode emit
         * @param data - pin identity to drop.
         */
        'pin/remove': PinRemoveData;
    }
}
/** Durable payload for {@link SessionEventMap} `pin/set`. */
export interface PinSetData {
    readonly pinId: string;
    readonly title: string;
    readonly body: string;
    readonly sourceKind: PinSourceKind;
    readonly sourceSeq?: number;
    /** Assistant message id when pinned from a Web card. */
    readonly sourceMessageId?: string;
}
/** Durable payload for {@link SessionEventMap} `pin/remove`. */
export interface PinRemoveData {
    readonly pinId: string;
}
/** Where a pin's body was taken from. */
export type PinSourceKind = 'tool' | 'assistant' | 'manual';
/** Folded live pin after replaying `pin/set` / `pin/remove`. */
export interface Pin {
    readonly pinId: string;
    readonly title: string;
    readonly body: string;
    readonly sourceKind: PinSourceKind;
    readonly sourceSeq?: number;
    readonly sourceMessageId?: string;
}
type CaptureTarget = 'last' | 'tool' | 'assistant';
interface Capture {
    readonly title: string;
    readonly body: string;
    readonly sourceKind: PinSourceKind;
    readonly sourceSeq?: number;
    readonly sourceMessageId?: string;
}
/**
 * Truncate oversized bodies and mark the cut so recall stays honest.
 * @param text - raw captured text.
 * @returns body stored on the pin event.
 */
export declare function clampBody(text: string): string;
/**
 * Fold the session log into the active pin map (last write per id wins).
 * @param session - session whose events are authoritative.
 * @returns pins in insertion order of their latest `pin/set`.
 */
export declare function foldPins(session: Session): Pin[];
/** Register global pin/recall commands for every composed command adapter. */
export declare function apply(ctx: Context): void;
/** Exported for tests: inspect capturable events without mutating the session. */
export declare function debugCapture(session: Session, target?: CaptureTarget): Capture | undefined;
export {};
