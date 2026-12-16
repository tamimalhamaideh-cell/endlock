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
      if (!THREE.CapsuleGeometry) {
        THREE.CapsuleGeometry = function(radius, length, capSegments, radialSegments) {
          THREE.BufferGeometry.call(this);
          this.type = 'CapsuleGeometry';

          var rad = typeof radius === 'number' ? radius : 1;
          var len = typeof length === 'number' ? length : 1;
          var capSegs = Math.max(1, Math.floor(capSegments || 4));
          var radSegs = Math.max(4, Math.floor(radialSegments || 8));

          var cylGeo = new THREE.CylinderGeometry(rad, rad, len, radSegs, 1, true);
          var topSphereGeo = new THREE.SphereGeometry(rad, radSegs, capSegs, 0, Math.PI * 2, 0, Math.PI * 0.5);
          var botSphereGeo = new THREE.SphereGeometry(rad, radSegs, capSegs, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);

          topSphereGeo.translate(0, len * 0.5, 0);
          botSphereGeo.translate(0, -len * 0.5, 0);

          var geometries = [cylGeo, topSphereGeo, botSphereGeo];
          if (THREE.BufferGeometryUtils && typeof THREE.BufferGeometryUtils.mergeBufferGeometries === 'function') {
            var merged = THREE.BufferGeometryUtils.mergeBufferGeometries(geometries, true);
            if (merged) {
              this.copy(merged);
              merged.dispose();
            }
          } else {
            this.copy(cylGeo);
          }

          for (var i = 0; i < geometries.length; i++) {
            if (geometries[i] && typeof geometries[i].dispose === 'function') {
              geometries[i].dispose();
            }
          }
        };

        if (THREE.BufferGeometry && THREE.BufferGeometry.prototype) {
          THREE.CapsuleGeometry.prototype = Object.create(THREE.BufferGeometry.prototype);
          THREE.CapsuleGeometry.prototype.constructor = THREE.CapsuleGeometry;
        }
      }
    } catch (e) {}
  })();
`;
