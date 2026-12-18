<script setup lang="ts">
import { computed, ref } from 'vue';
import { Coins } from 'lucide-vue-next';
import BaseButton from '@/components/ui/BaseButton.vue';
import {
  CONSUMABLES,
  DRONES,
  UPGRADES,
  WEAPONS,
  type DroneId,
} from '@/features/orbit/orbit.data';
import {
  buyConsumable,
  buyDrone,
  buyOrEquipWeapon,
  buySlot,
  buyUpgrade,
  droneLevel,
  nextDroneCost,
  nextSlotCost,
  nextUpgradeCost,
  toggleDrone,
  upgradeLevel,
  type OrbitSave,
} from '@/features/orbit/orbit.save';

const props = defineProps<{
  save: OrbitSave;
  continueLabel: string;
  quote: string;
}>();

const emit = defineEmits<{
  (e: 'changed', ok: boolean): void;
  (e: 'continue'): void;
}>();

type Tab = 'ship' | 'drones' | 'supplies';
const tab = ref<Tab>('ship');
const tabs: { id: Tab; label: string }[] = [
  { id: 'ship', label: 'Nave e armas' },
  { id: 'drones', label: 'Drones' },
  { id: 'supplies', label: 'Suprimentos' },
];

const credits = computed(() => props.save.credits);

function act(fn: () => boolean): void {
  emit('changed', fn());
}

function pips(level: number, max: number): string {
  return '■'.repeat(level) + '□'.repeat(Math.max(0, max - level));
}
</script>

<template>
  <div class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/88 p-4">
    <div class="draft-frame draft-frame--accent flex max-h-full w-full max-w-[860px] flex-col bg-[#0B0D1A] p-5">
      <header class="flex items-center justify-between gap-4 border-b border-[var(--line)] pb-3">
        <div>
          <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
            Posto Âncora
          </div>
          <div class="mt-1 text-sm italic text-[#FACC15]">“{{ quote }}”</div>
        </div>
        <div class="flex items-center gap-2 font-mono-lex text-lg font-bold text-[#FACC15]">
          <Coins class="h-5 w-5" />
          {{ credits }}
        </div>
      </header>

      <nav class="mt-3 flex gap-1.5">
        <button
          v-for="t in tabs"
          :key="t.id"
          type="button"
          class="cursor-pointer border px-3 py-1.5 font-mono-lex text-[11px] uppercase tracking-[0.12em] transition-colors"
          :class="
            tab === t.id
              ? 'border-[var(--lex-400)]/60 bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
              : 'border-[var(--line)] text-[var(--fg-3)] hover:text-[var(--fg-1)]'
          "
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </nav>

      <div class="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
        <!-- Nave e armas -->
        <template v-if="tab === 'ship'">
          <div class="mb-1 font-mono-lex text-[10px] uppercase tracking-[0.16em] text-[var(--fg-3)]">
            Melhorias permanentes
          </div>
          <div
            v-for="u in UPGRADES"
            :key="u.id"
            class="flex items-center justify-between gap-3 border-b border-[var(--line-subtle)] py-2"
          >
            <div class="min-w-0">
              <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                {{ u.name }}
                <span class="font-mono-lex text-[11px] tracking-widest text-[var(--lex-300)]">
                  {{ pips(upgradeLevel(save, u.id), u.costs.length) }}
                </span>
              </div>
              <div class="text-xs text-[var(--fg-3)]">{{ u.desc(upgradeLevel(save, u.id)) }}</div>
            </div>
            <BaseButton
              size="sm"
              :disabled="nextUpgradeCost(save, u.id) === null || credits < (nextUpgradeCost(save, u.id) ?? 0)"
              @click="act(() => buyUpgrade(save, u.id))"
            >
              {{ nextUpgradeCost(save, u.id) === null ? 'MÁX' : `${nextUpgradeCost(save, u.id)} ¢` }}
            </BaseButton>
          </div>

          <div class="mb-1 mt-4 font-mono-lex text-[10px] uppercase tracking-[0.16em] text-[var(--fg-3)]">
            Armas
          </div>
          <div
            v-for="w in WEAPONS"
            :key="w.id"
            class="flex items-center justify-between gap-3 border-b border-[var(--line-subtle)] py-2"
          >
            <div class="min-w-0">
              <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                <span class="inline-block h-2 w-2" :style="{ background: w.color }" />
                {{ w.name }}
                <span v-if="save.weapon === w.id" class="font-mono-lex text-[10px] text-[#4ADE80]">
                  EQUIPADA
                </span>
              </div>
              <div class="text-xs text-[var(--fg-3)]">{{ w.desc }}</div>
            </div>
            <BaseButton
              size="sm"
              :variant="save.weaponsOwned.includes(w.id) ? 'secondary' : 'primary'"
              :disabled="
                save.weapon === w.id || (!save.weaponsOwned.includes(w.id) && credits < w.cost)
              "
              @click="act(() => buyOrEquipWeapon(save, w.id))"
            >
              {{ save.weaponsOwned.includes(w.id) ? 'Equipar' : `${w.cost} ¢` }}
            </BaseButton>
          </div>
        </template>

        <!-- Drones -->
        <template v-else-if="tab === 'drones'">
          <div
            class="mb-2 flex items-center justify-between gap-3 border border-[var(--line)] p-3 text-xs text-[var(--fg-2)]"
          >
            <span>
              Slots de drone: <strong class="text-[var(--fg-0)]">{{ save.equipped.length }}/{{ save.slots }}</strong>
              — drones equipados orbitam a nave.
            </span>
            <BaseButton
              size="sm"
              :disabled="nextSlotCost(save) === null || credits < (nextSlotCost(save) ?? 0)"
              @click="act(() => buySlot(save))"
            >
              {{ nextSlotCost(save) === null ? 'MÁX' : `+ Slot · ${nextSlotCost(save)} ¢` }}
            </BaseButton>
          </div>
          <div
            v-for="d in DRONES"
            :key="d.id"
            class="flex items-center justify-between gap-3 border-b border-[var(--line-subtle)] py-2.5"
          >
            <div class="min-w-0">
              <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                <span class="inline-block h-2.5 w-2.5" :style="{ background: d.color }" />
                {{ d.name }}
                <span class="font-mono-lex text-[11px] tracking-widest text-[var(--lex-300)]">
                  {{ pips(droneLevel(save, d.id), 3) }}
                </span>
                <span
                  v-if="save.equipped.includes(d.id as DroneId)"
                  class="font-mono-lex text-[10px] text-[#4ADE80]"
                >
                  EQUIPADO
                </span>
              </div>
              <div class="text-xs text-[var(--fg-3)]">{{ d.desc(Math.max(1, droneLevel(save, d.id))) }}</div>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <BaseButton
                v-if="droneLevel(save, d.id) > 0"
                size="sm"
                variant="secondary"
                @click="act(() => toggleDrone(save, d.id))"
              >
                {{ save.equipped.includes(d.id) ? 'Desequipar' : 'Equipar' }}
              </BaseButton>
              <BaseButton
                size="sm"
                :disabled="nextDroneCost(save, d.id) === null || credits < (nextDroneCost(save, d.id) ?? 0)"
                @click="act(() => buyDrone(save, d.id))"
              >
                {{
                  nextDroneCost(save, d.id) === null
                    ? 'MÁX'
                    : `${droneLevel(save, d.id) === 0 ? 'Comprar' : 'Evoluir'} · ${nextDroneCost(save, d.id)} ¢`
                }}
              </BaseButton>
            </div>
          </div>
        </template>

        <!-- Suprimentos -->
        <template v-else>
          <div
            v-for="(def, key) in CONSUMABLES"
            :key="key"
            class="flex items-center justify-between gap-3 border-b border-[var(--line-subtle)] py-3"
          >
            <div>
              <div class="text-sm font-semibold text-[var(--fg-0)]">
                {{ def.name }}
                <span class="ml-2 font-mono-lex text-[11px] text-[var(--lex-300)]">
                  {{ save[key] }}/{{ def.max }}
                </span>
              </div>
              <div class="text-xs text-[var(--fg-3)]">{{ def.desc }}</div>
            </div>
            <BaseButton
              size="sm"
              :disabled="save[key] >= def.max || credits < def.cost"
              @click="act(() => buyConsumable(save, key))"
            >
              {{ save[key] >= def.max ? 'CHEIO' : `${def.cost} ¢` }}
            </BaseButton>
          </div>
          <p class="mt-4 text-xs text-[var(--fg-3)]">
            Dica da Cora: power-ups caem dos inimigos. Pegue as letras: T (triplo), R (cadência), E (escudo),
            D (dano dobrado), N (nova) e + (reparo).
          </p>
        </template>
      </div>

      <footer class="mt-4 flex justify-end border-t border-[var(--line)] pt-3">
        <BaseButton size="lg" @click="emit('continue')">{{ continueLabel }}</BaseButton>
      </footer>
    </div>
  </div>
</template>
