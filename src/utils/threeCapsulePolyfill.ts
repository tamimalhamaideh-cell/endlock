// ---------------------------------------------------------------------------
// THREE.CapsuleGeometry & r128 Compatibility Polyfills for Three.js r128 (window.THREE)
// ---------------------------------------------------------------------------

export const THREE_CAPSULE_GEOMETRY_POLYFILL_SCRIPT = `
  (function() {
    try {
      if (typeof window === 'undefined' || !window.THREE) return;
      var THREE = window.THREE;

      // 1) THREE.Object3D.prototype.forEach polyfill for grouped mesh iteration
      if (THREE.Object3D && THREE.Object3D.prototype && !THREE.Object3D.prototype.forEach) {
        THREE.Object3D.prototype.forEach = function(fn, thisArg) {
          if (typeof fn !== 'function') return;
          var children = this.children.slice();
          for (var i = 0; i < children.length; i++) {
            fn.call(thisArg, children[i], i, children);
          }
        };
      }

      // 2) r128 Fallback Aliases
      if (!THREE.RoundedBoxGeometry && THREE.BoxGeometry) {
        THREE.RoundedBoxGeometry = THREE.BoxGeometry;
      }
      if (!THREE.SRGBColorSpace) {
        THREE.SRGBColorSpace = 'srgb';
      }
      if (!THREE.LinearSRGBColorSpace) {
        THREE.LinearSRGBColorSpace = 'srgb-linear';
      }

      // 3) THREE.CapsuleGeometry constructor polyfill
      if (THREE.CylinderGeometry && !THREE.CapsuleGeometry) {
        THREE.CapsuleGeometry = class CapsuleGeometry extends THREE.CylinderGeometry {
          constructor(radius, length, capSubdivisions, radialSegments) {
            var r = typeof radius === 'number' ? radius : 0.5;
            var l = typeof length === 'number' ? length : 1;
            super(r, r, l + r * 2, radialSegments || 8);
            this.type = 'CapsuleGeometry';
          }
        };
      }
    } catch (e) {}
  })();
`;
