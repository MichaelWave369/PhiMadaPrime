import FT0

open PhiEpisteme.FT0

-- Lock the definition bodies independently of the proof tactic.
example (d p r : Fin 12) :
    (encodeCore d p r).val = 144 * d.val + 12 * p.val + r.val := rfl
example (l d p r : Fin 12) :
    (encodeLayered l d p r).val = 1728 * l.val + 144 * d.val + 12 * p.val + r.val := rfl

example (i : Fin 1728) :
    let t := decodeCore i
    (t.1.val, t.2.1.val, t.2.2.val) = (i.val / 144, i.val / 12 % 12, i.val % 12) := rfl
example (i : Fin 20736) :
    let t := decodeLayered i
    (t.1.val, t.2.1.val, t.2.2.1.val, t.2.2.2.val) =
      (i.val / 1728, i.val / 144 % 12, i.val / 12 % 12, i.val % 12) := rfl

-- Lock the public theorem types. Compilation alone is not a statement audit.
example : ∀ d p r : Fin 12, decodeCore (encodeCore d p r) = (d,p,r) :=
  core_decode_encode
example : ∀ i : Fin 1728, let t := decodeCore i; encodeCore t.1 t.2.1 t.2.2 = i :=
  core_encode_decode
example : ∀ l d p r : Fin 12, decodeLayered (encodeLayered l d p r) = (l,d,p,r) :=
  layered_decode_encode
example : ∀ i : Fin 20736, let t := decodeLayered i; encodeLayered t.1 t.2.1 t.2.2.1 t.2.2.2 = i :=
  layered_encode_decode

#print axioms PhiEpisteme.FT0.core_decode_encode
#print axioms PhiEpisteme.FT0.core_encode_decode
#print axioms PhiEpisteme.FT0.layered_decode_encode
#print axioms PhiEpisteme.FT0.layered_encode_decode

