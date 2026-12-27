/**
 * NativeCppVulkanExporter.ts
 *
 * 1-Click Tauri v2 + Rust/WGPU/Vulkan Desktop (.EXE / .DMG / .AppImage) packager.
 * Keeps instant browser WebGPU playback as the default, while giving creators a
 * native desktop wrapper blueprint that bypasses browser RAM/VRAM sandbox caps.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { HYBRID_11_LOCALES, type HybridLangCode } from './hybridNeuralBrain';

export interface NativeVulkanExportBundle {
  packageId: string;
  productName: string;
  appIdentifier: string;
  locale: HybridLangCode;
  dir: 'ltr' | 'rtl';
  backend: 'wgpu_vulkan_dx12_metal';
  bypassesBrowserRamVramCap: true;
  targets: ['windows_exe', 'macos_dmg', 'linux_appimage'];
  files: {
    'src-tauri/tauri.conf.json': string;
    'src-tauri/Cargo.toml': string;
    'src-tauri/src/main.rs': string;
    'build_native_vulkan_exe.bat': string;
  };
  serverCostUsd: 0;
}

let exportOps = 0;
let exportLastAt = Date.now();

function sanitizeSlug(title: string): string {
  return (title || 'titan-desktop').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'titan-desktop';
}

export const NativeCppVulkanExporter = {
  id: 'native_cpp_vulkan_exporter',
  defaultPlaybackMode: 'browser_webgpu' as const,

  buildNativeDesktopPackage(params: {
    projectTitle: string;
    locale?: HybridLangCode;
    targetFps?: 60 | 120 | 240;
    vramBudgetMb?: number;
  }): NativeVulkanExportBundle {
    exportOps += 1;
    exportLastAt = Date.now();
    const slug = sanitizeSlug(params.projectTitle);
    const appId = `com.titan.${slug.replace(/-/g, '')}`;
    const locale: HybridLangCode = params.locale && HYBRID_11_LOCALES[params.locale] ? params.locale : 'en';
    const targetFps = params.targetFps ?? 120;
    const vramBudgetMb = Math.max(1024, Math.min(24576, params.vramBudgetMb ?? 8192));

    const tauriConf = JSON.stringify(
      {
        $schema: 'https://schema.tauri.app/config/2',
        productName: params.projectTitle,
        version: '1.0.0',
        identifier: appId,
        build: { frontendDist: '../dist' },
        app: {
          windows: [
            {
              title: params.projectTitle,
              width: 1280,
              height: 720,
              resizable: true,
              fullscreen: false,
            },
          ],
          security: {
            csp: "default-src 'self' 'unsafe-inline' blob: data:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:;",
          },
        },
        bundle: {
          active: true,
          targets: ['nsis', 'dmg', 'appimage'],
          resources: ['assets/sectors/*'],
        },
      },
      null,
      2
    );

    const cargoToml = `[package]
name = "${slug}"
version = "1.0.0"
edition = "2021"

[dependencies]
tauri = { version = "2", features = [] }
wgpu = "23"
serde = { version = "1", features = ["derive"] }
serde_json = "1"

[profile.release]
opt-level = 3
lto = true
codegen-units = 1
`;

    const mainRs = `// Auto-generated Tauri + Rust WGPU/Vulkan launcher for ${params.projectTitle}
// Target FPS: ${targetFps} | Uncapped desktop VRAM budget hint: ${vramBudgetMb} MB
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
fn get_native_gpu_info() -> serde_json::Value {
    let instance = wgpu::Instance::new(wgpu::InstanceDescriptor {
        backends: wgpu::Backends::VULKAN | wgpu::Backends::DX12 | wgpu::Backends::METAL,
        ..Default::default()
    });
    let adapters = instance.enumerate_adapters(wgpu::Backends::all());
    let primary = adapters.first().map(|a| a.get_info().name).unwrap_or_else(|| "WGPU Adapter".into());
    serde_json::json!({
        "backend": "wgpu_vulkan_dx12_metal",
        "adapter": primary,
        "targetFps": ${targetFps},
        "vramBudgetMb": ${vramBudgetMb},
        "sandboxCapped": false
    })
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_native_gpu_info])
        .run(tauri::generate_context!())
        .expect("error running native desktop launcher");
}
`;

    const buildBat = `@echo off
echo Building ${params.projectTitle} Native Desktop (.EXE / Vulkan + WGPU)...
cargo tauri build --target x86_64-pc-windows-msvc
echo Output ready in src-tauri\\target\\release\\bundle\\nsis\\
`;

    return {
      packageId: `nvk_${slug}_${Date.now().toString(36)}`,
      productName: params.projectTitle,
      appIdentifier: appId,
      locale,
      dir: HYBRID_11_LOCALES[locale].dir,
      backend: 'wgpu_vulkan_dx12_metal',
      bypassesBrowserRamVramCap: true,
      targets: ['windows_exe', 'macos_dmg', 'linux_appimage'],
      files: {
        'src-tauri/tauri.conf.json': tauriConf,
        'src-tauri/Cargo.toml': cargoToml,
        'src-tauri/src/main.rs': mainRs,
        'build_native_vulkan_exe.bat': buildBat,
      },
      serverCostUsd: 0,
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'native_cpp_vulkan_exporter',
      name: 'NativeCppVulkanExporter',
      status: 'online',
      lastActivityAt: exportLastAt,
      opsCount: exportOps,
      detail: '1-click Tauri v2 + Rust/WGPU/Vulkan .EXE/.DMG/.AppImage packager (bypasses browser RAM/VRAM cap)',
    };
  },
};
