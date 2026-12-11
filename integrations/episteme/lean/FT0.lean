import Lean

/-!
FT-0.v1. Exact base-12 mixed-radix labels, not a statement about physics.
Only the translated arithmetic definitions and inverse laws are in scope.
-/
namespace PhiEpisteme.FT0

def encodeCore (d p r : Fin 12) : Fin 1728 :=
  ⟨144 * d.val + 12 * p.val + r.val, by
    have hd := d.isLt
    have hp := p.isLt
    have hr := r.isLt
    omega⟩

def decodeCore (i : Fin 1728) : Fin 12 × Fin 12 × Fin 12 :=
  (⟨i.val / 144, by have hi := i.isLt; omega⟩,
   ⟨i.val / 12 % 12, by omega⟩, ⟨i.val % 12, by omega⟩)

def encodeLayered (l d p r : Fin 12) : Fin 20736 :=
  ⟨1728 * l.val + 144 * d.val + 12 * p.val + r.val, by
    have hl := l.isLt
    have hd := d.isLt
    have hp := p.isLt
    have hr := r.isLt
    omega⟩

def decodeLayered (i : Fin 20736) : Fin 12 × Fin 12 × Fin 12 × Fin 12 :=
  (⟨i.val / 1728, by have hi := i.isLt; omega⟩,
   ⟨i.val / 144 % 12, by omega⟩,
   ⟨i.val / 12 % 12, by omega⟩, ⟨i.val % 12, by omega⟩)

theorem core_decode_encode (d p r : Fin 12) :
    decodeCore (encodeCore d p r) = (d, p, r) := by
  have hd := d.isLt
  have hp := p.isLt
  have hr := r.isLt
  apply Prod.ext
  · apply Fin.ext
    change (144 * d.val + 12 * p.val + r.val) / 144 = d.val
    omega
  · apply Prod.ext
    · apply Fin.ext
      change (144 * d.val + 12 * p.val + r.val) / 12 % 12 = p.val
      omega
    · apply Fin.ext
      change (144 * d.val + 12 * p.val + r.val) % 12 = r.val
      omega

theorem core_encode_decode (i : Fin 1728) :
    let (d, p, r) := decodeCore i
    encodeCore d p r = i := by
  apply Fin.ext
  change 144 * (i.val / 144) + 12 * (i.val / 12 % 12) + i.val % 12 = i.val
  omega

theorem layered_decode_encode (l d p r : Fin 12) :
    decodeLayered (encodeLayered l d p r) = (l, d, p, r) := by
  have hl := l.isLt
  have hd := d.isLt
  have hp := p.isLt
  have hr := r.isLt
  apply Prod.ext
  · apply Fin.ext
    change (1728*l.val + 144*d.val + 12*p.val + r.val) / 1728 = l.val
    omega
  · apply Prod.ext
    · apply Fin.ext
      change (1728*l.val + 144*d.val + 12*p.val + r.val) / 144 % 12 = d.val
      omega
    · apply Prod.ext
      · apply Fin.ext
        change (1728*l.val + 144*d.val + 12*p.val + r.val) / 12 % 12 = p.val
        omega
      · apply Fin.ext
        change (1728*l.val + 144*d.val + 12*p.val + r.val) % 12 = r.val
        omega

theorem layered_encode_decode (i : Fin 20736) :
    let (l, d, p, r) := decodeLayered i
    encodeLayered l d p r = i := by
  apply Fin.ext
  change 1728*(i.val / 1728) + 144*(i.val / 144 % 12) + 12*(i.val / 12 % 12) + i.val % 12 = i.val
  omega

end PhiEpisteme.FT0

