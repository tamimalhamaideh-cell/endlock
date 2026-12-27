/**
 * HumanTasteStudio.ts
 *
 * Interactive "Director's Chair" Co-Creation Engine.
 * Lets creators walk through their generated 3D world, click any NPC,
 * street corner, building prop, or cutscene line, rewrite dialogue/jokes/
 * slang/plot twists live in plain Arabic/English (all 11 languages RTL/LTR),
 * or record a 3-second local microphone voice line (ZeroShotVoiceActor).
 *
 * Persists every human tweak cleanly via:
 *   - ModularASTPatcher (targeted AST section patching without clobbering unrelated code)
 *   - ShardedHubAndVault.saveTimelineSnapshots (v1 -> v100+ history in OPFSDiskVault)
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import type { ProjectVersionSnapshot } from '@/types';
import { HYBRID_11_LOCALES, OPFSDiskVault, detectHybridLanguage, type HybridLangCode } from './hybridNeuralBrain';
import { ModularASTPatcher } from './titanForgeEnsemble';
import { ShardedHubAndVault } from './studioHyperScaleCore';
import { ZeroShotVoiceActor } from './AuteurShowrunner';

export type EditableTargetKind = 'npc' | 'street_corner' | 'building_prop' | 'cutscene_line';

export interface HumanTasteEdit {
  editId: string;
  scopeKey: string;
  version: number;
  targetKind: EditableTargetKind;
  targetId: string;
  targetLabel: string;
  newText: string;
  locale: HybridLangCode;
  dir: 'ltr' | 'rtl';
  voiceSampleId?: string;
  voiceDurationSec?: number;
  createdAt: number;
}

export interface DirectorPatchReceipt {
  edit: HumanTasteEdit;
  patchedCode: string;
  snapshotVersion: number;
  totalSnapshotsStored: number;
  persistedToOpfs: boolean;
  uploadedToServer: false;
  serverCostUsd: 0;
}

const editHistory = new Map<string, HumanTasteEdit[]>();
const snapshotHistory = new Map<string, ProjectVersionSnapshot[]>();
let studioOps = 0;
let studioLastAt = Date.now();

function escapeJsString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
}

export const HumanTasteStudio = {
  id: 'human_taste_studio',
  maxVoiceClipSeconds: 3 as const,

  async applyDirectorEdit(params: {
    scopeKey: string;
    existingCode: string;
    targetKind: EditableTargetKind;
    targetId: string;
    targetLabel: string;
    newText: string;
    locale?: HybridLangCode;
    attach3sVoiceClip?: boolean;
  }): Promise<DirectorPatchReceipt> {
    studioOps += 1;
    studioLastAt = Date.now();

    const detected = params.locale || detectHybridLanguage(params.newText).code;
    const locale: HybridLangCode = HYBRID_11_LOCALES[detected] ? detected : 'en';
    const dir = HYBRID_11_LOCALES[locale].dir;

    const list = editHistory.get(params.scopeKey) || [];
    const nextVersion = list.length + 1;

    let voiceSampleId: string | undefined;
    let voiceDurationSec: number | undefined;
    if (params.attach3sVoiceClip) {
      voiceSampleId = `dir_voice_${params.targetId}_v${nextVersion}`;
      voiceDurationSec = 3;
      await ZeroShotVoiceActor.registerCreatorMicSample({
        id: voiceSampleId,
        label: `${params.targetLabel} (3s Director Take)`,
        locale,
      });
    }

    const edit: HumanTasteEdit = {
      editId: `ht_${params.scopeKey}_v${nextVersion}`,
      scopeKey: params.scopeKey,
      version: nextVersion,
      targetKind: params.targetKind,
      targetId: params.targetId,
      targetLabel: params.targetLabel,
      newText: params.newText.trim(),
      locale,
      dir,
      voiceSampleId,
      voiceDurationSec,
      createdAt: Date.now(),
    };

    const nextEdits = [...list, edit];
    editHistory.set(params.scopeKey, nextEdits);

    const astSection =
      params.targetKind === 'cutscene_line'
        ? 'UI_BINDINGS'
        : params.targetKind === 'npc'
          ? 'ENTITIES'
          : 'SYSTEMS';

    const overrideMap = Object.fromEntries(
      nextEdits.map((e) => [
        `${e.targetKind}:${e.targetId}`,
        { text: e.newText, locale: e.locale, dir: e.dir, voiceSampleId: e.voiceSampleId || null },
      ])
    );
    const patchBody = `window.__HUMAN_TASTE_OVERRIDES__ = Object.assign(window.__HUMAN_TASTE_OVERRIDES__ || {}, JSON.parse(\`${escapeJsString(
      JSON.stringify(overrideMap)
    )}\`));`;
    const patchedCode = ModularASTPatcher.patchSection(params.existingCode || '', astSection, patchBody);

    const snaps = snapshotHistory.get(params.scopeKey) || [];
    const snapshot: ProjectVersionSnapshot = {
      id: edit.editId,
      version: nextVersion,
      prompt: `Director Edit (${params.targetKind}): ${params.targetLabel}`,
      code: patchedCode,
      timestamp: edit.createdAt,
    };
    const nextSnaps = [...snaps, snapshot].slice(-500);
    snapshotHistory.set(params.scopeKey, nextSnaps);

    const savedSnaps = await ShardedHubAndVault.opfsVault.saveTimelineSnapshots(params.scopeKey, nextSnaps);
    const savedEdits = await OPFSDiskVault.writeJson(`human_taste_${params.scopeKey}.json`, nextEdits);

    return {
      edit,
      patchedCode,
      snapshotVersion: nextVersion,
      totalSnapshotsStored: nextSnaps.length,
      persistedToOpfs: savedSnaps && savedEdits,
      uploadedToServer: false,
      serverCostUsd: 0,
    };
  },

  async loadHistory(scopeKey: string): Promise<HumanTasteEdit[]> {
    const cached = editHistory.get(scopeKey);
    if (cached) return cached;
    const disk = await OPFSDiskVault.readJson<HumanTasteEdit[]>(`human_taste_${scopeKey}.json`);
    if (Array.isArray(disk)) {
      editHistory.set(scopeKey, disk);
      return disk;
    }
    return [];
  },

  getSnapshots(scopeKey: string): ProjectVersionSnapshot[] {
    return snapshotHistory.get(scopeKey) || [];
  },

  getMetrics(): ConnectedEngineMetrics {
    let totalEdits = 0;
    for (const arr of editHistory.values()) totalEdits += arr.length;
    return {
      id: 'human_taste_studio',
      name: 'HumanTasteStudio',
      status: 'online',
      lastActivityAt: studioLastAt,
      opsCount: studioOps,
      detail: `Director's Chair · ModularASTPatcher + TimelineSnapshots (v1→v500) + 3s ZeroShotVoiceActor · edits=${totalEdits}`,
    };
  },
};
