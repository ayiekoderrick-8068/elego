# Elego implementation acceptance checklist

The live Figma master is the authoritative design. Preserve original 15 screens and use exact node-level properties for all implementation.

- [ ] Compare each implemented view to the corresponding master frame at 390 × 844.
- [ ] Verify font, weight, text wrapping, spacing, icon size, borders, shadows and selected states.
- [ ] Preserve glass navigation, material opacity, background blur and dark theme.
- [ ] Test safe areas, smaller Android devices and larger phones; avoid overlap.
- [ ] Preserve passenger and driver role separation and workflows.
- [ ] Test reduced transparency/motion, contrast, screen readers and touch targets.
- [ ] Integrate real authentication, maps/routing, GPS, payment providers and secure backend separately. Sample data in Figma is illustrative.
- [ ] Test navigation flows, failure/empty/loading states, payments and security before deployment.

The Figma prototype has 193 navigation connections across its 38 frames. These are design interactions, not functional integrations. Native Liquid Glass refraction and haptics are not implemented.
