/* Remappable keyboard input; storage failure never prevents play. */
(() => {
  const F = globalThis.Fracture ||= {};
  const defaults = {
    left: ["ArrowLeft","KeyA"], right: ["ArrowRight","KeyD"],
    up: ["ArrowUp","KeyW"], down: ["ArrowDown","KeyS"],
    jump: ["Space"], dash: ["ShiftLeft","ShiftRight"], restart: ["KeyR"], pause: ["Escape"]
  };
  const names = F.actionNames = {
    left: "Move left", right: "Move right", up: "Aim up", down: "Aim down",
    jump: "Jump", dash: "Dash", restart: "Restart", pause: "Pause"
  };
  const storageKey = "fracture.bindings.v1";
  const fresh = () => Object.fromEntries(Object.entries(defaults).map(([k,v]) => [k,[...v]]));
  F.keyName = code => ({ ArrowLeft:"←", ArrowRight:"→", ArrowUp:"↑", ArrowDown:"↓", Space:"Space", Escape:"Esc",
    ShiftLeft:"Left Shift", ShiftRight:"Right Shift", ControlLeft:"Left Ctrl", ControlRight:"Right Ctrl",
    AltLeft:"Left Alt", AltRight:"Right Alt" }[code] || code.replace(/^Key|^Digit/,""));
  F.Input = class {
    constructor() {
      this.keys = new Set(); this.edges = new Set(); this.bindings = fresh();
      try {
        const stored = JSON.parse(localStorage.getItem(storageKey));
        const actions = Object.keys(defaults);
        if (stored && actions.every(a => Array.isArray(stored[a]) && stored[a].length &&
                stored[a].every(c => typeof c === "string" && c.length && c.length < 40)) &&
                new Set(actions.flatMap(a => stored[a])).size === actions.flatMap(a => stored[a]).length) {
          this.bindings = Object.fromEntries(actions.map(a=>[a,stored[a]]));
        }
      } catch {}
    }
    action(code) { return Object.keys(this.bindings).find(a => this.bindings[a].includes(code)); }
    press(code) { if (!this.keys.has(code)) this.edges.add(code); this.keys.add(code); }
    release(code) { this.keys.delete(code); }
    held(a) { return this.bindings[a].some(c => this.keys.has(c)); }
    pressed(a) { return this.bindings[a].some(c => this.edges.has(c)); }
    flush() { this.edges.clear(); }
    clear() { this.keys.clear(); this.flush(); }
    persist() { try { localStorage.setItem(storageKey,JSON.stringify(this.bindings)); } catch {} }
    remap(a, code) {
      const assigned = this.action(code);
      if (assigned && assigned !== a) return "Already assigned to " + names[assigned] + ".";
      this.bindings[a]=[code]; this.clear(); this.persist(); return "";
    }
    restore() { this.bindings=fresh(); this.clear(); this.persist(); }
    label(a) {
      return a === "dash" && this.bindings[a].join() === "ShiftLeft,ShiftRight" ? "Shift" :
        this.bindings[a].map(F.keyName).join(" / ");
    }
  };
})();
