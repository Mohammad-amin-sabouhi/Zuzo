'use strict';
/* Zuzo — hardware inspection and local model recommendations (main process). */
const os = require('os');
const { execFile } = require('child_process');

function run(cmd, args, timeout = 3500) {
  return new Promise((resolve) => {
    try {
      execFile(cmd, args, { windowsHide: true, timeout }, (err, stdout) => resolve(err ? '' : String(stdout || '')));
    } catch { resolve(''); }
  });
}

async function gpuInfo() {
  if (process.platform !== 'win32') return [];
  const ps = [
    "$ErrorActionPreference='SilentlyContinue';",
    "$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion);",
    "$reg = @();",
    "Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}' | ForEach-Object {",
    "  $p = Get-ItemProperty $_.PSPath;",
    "  $m = $p.'HardwareInformation.qwMemorySize';",
    "  if ($p.DriverDesc -and $m) {",
    "    $bytes = 0;",
    "    try { $bytes = [double]$m } catch { $bytes = 0 };",
    "    if ($bytes -le 0 -and $m -is [byte[]]) { for ($i = [Math]::Min($m.Length, 8) - 1; $i -ge 0; $i--) { $bytes = $bytes * 256 + $m[$i] } };",
    "    if ($bytes -gt 0) { $reg += [pscustomobject]@{ Name = [string]$p.DriverDesc; Memory = $bytes } }",
    "  }",
    "};",
    "[pscustomobject]@{ gpus = $gpus; reg = $reg } | ConvertTo-Json -Depth 4 -Compress",
  ].join(' ');
  const out = await run('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', ps], 5000);
  if (!out.trim()) return [];
  try {
    const j = JSON.parse(out);
    const arr = Array.isArray(j.gpus) ? j.gpus : (j.gpus ? [j.gpus] : []);
    const reg = Array.isArray(j.reg) ? j.reg : (j.reg ? [j.reg] : []);
    return arr.map(x => {
      const name = String(x.Name || '').trim();
      const raw = Math.abs(Number(x.AdapterRAM) || 0);
      const capped = raw >= 4294000000;
      const nm = name.toLowerCase();
      const hit = reg.find(r => {
        const rn = String((r && r.Name) || '').toLowerCase();
        return rn && (rn === nm || nm.includes(rn) || rn.includes(nm));
      });
      let bytes = raw;
      let approx = false;
      if (hit && Number(hit.Memory) > 0) bytes = Number(hit.Memory);
      else if (capped) { bytes = 4294967296; approx = true; }
      return {
        name,
        vramMB: Math.round(bytes / 1048576),
        driver: String(x.DriverVersion || ''),
        vramApprox: approx,
      };
    }).filter(x => x.name);
  } catch { return []; }
}

function model(id, size, noteFa, noteEn) { return { id, size, noteFa, noteEn }; }

function recommendations(tier, ramGB, vramGB) {
  const gpuBoost = vramGB >= 8;
  if (tier === 'low') {
    return {
      chat: [
        model('llama3.2:1b', '1.3 GB', 'سریع‌ترین گزینه برای سیستم‌های کم‌رم', 'Fastest option for low-RAM systems'),
        model('qwen2.5:1.5b', '1.0 GB', 'فارسی و انگلیسی خوب، سبک', 'Good Persian and English, very light'),
        model('gemma2:2b', '1.6 GB', 'کیفیت بهتر با مصرف رم کم', 'Better quality with low RAM use'),
      ],
      coding: [
        model('qwen2.5-coder:1.5b', '1.0 GB', 'کدنویسی سبک برای سیستم ضعیف', 'Light coding model for weak systems'),
        model('deepseek-coder:1.3b', '0.8 GB', 'تکمیل کد سریع', 'Fast code completion'),
      ],
      live: [
        model('llama3.2:1b', '1.3 GB', 'پاسخ کوتاه و سریع برای Live', 'Short fast answers for Live'),
        model('qwen2.5:1.5b', '1.0 GB', 'پاسخ فارسی بهتر', 'Better Persian answers'),
      ],
      mouse: [
        model('moondream', '1.7 GB', 'مدل بینایی سبک برای کنترل صفحه', 'Light vision model for screen control'),
      ],
      fast: [
        model('llama3.2:1b', '1.3 GB', 'کم‌حجم‌ترین مدل برای پاسخ فوری', 'Smallest model for instant replies'),
      ],
    };
  }
  if (tier === 'mid') {
    return {
      chat: [
        model('llama3.2:3b', '2.0 GB', 'متعادل و روان روی ۸ تا ۱۶ گیگ رم', 'Balanced and smooth on 8–16 GB RAM'),
        model('qwen2.5:3b', '1.9 GB', 'فارسی و انگلیسی قوی', 'Strong Persian and English'),
        model('gemma2:2b', '1.6 GB', 'سبک‌تر با کیفیت خوب', 'Lighter with good quality'),
      ],
      coding: [
        model('qwen2.5-coder:3b', '1.9 GB', 'بهترین انتخاب کدنویسی در این سطح', 'Best coding choice at this tier'),
        model('qwen2.5-coder:7b', '4.7 GB', 'کیفیت بالاتر اگر ۱۶ گیگ رم داری', 'Higher quality if you have 16 GB RAM'),
      ],
      live: [
        model('llama3.2:3b', '2.0 GB', 'پاسخ سریع و طبیعی برای Live', 'Fast natural answers for Live'),
        model('qwen2.5:3b', '1.9 GB', 'فارسی بهتر', 'Better Persian'),
      ],
      mouse: [
        model('moondream', '1.7 GB', 'سبک و سریع برای دیدن صفحه', 'Light and fast for screen vision'),
        model('llava:7b', '4.7 GB', 'دقت بیشتر در تشخیص عناصر صفحه', 'More accurate screen element recognition'),
      ],
      fast: [
        model('llama3.2:1b', '1.3 GB', 'پاسخ فوری', 'Instant replies'),
        model('qwen2.5:1.5b', '1.0 GB', 'سبک و سریع', 'Light and fast'),
      ],
    };
  }
  if (tier === 'high') {
    return {
      chat: [
        model('qwen2.5:7b', '4.7 GB', 'کیفیت بالا با سرعت خوب', 'High quality with good speed'),
        model('llama3.1:8b', '4.9 GB', 'همه‌کاره و قابل اعتماد', 'Versatile and reliable'),
        model('gemma2:9b', '5.4 GB', 'پاسخ‌های دقیق‌تر', 'More precise answers'),
      ],
      coding: [
        model('qwen2.5-coder:7b', '4.7 GB', 'بهترین تعادل کیفیت و سرعت کدنویسی', 'Best coding quality/speed balance'),
        model('qwen2.5-coder:14b', '9.0 GB', 'کیفیت بالاتر برای پروژه‌های بزرگ', 'Higher quality for larger projects'),
      ],
      live: [
        model('qwen2.5:7b', '4.7 GB', 'پاسخ فارسی روان و سریع', 'Fluent fast Persian answers'),
        model('llama3.1:8b', '4.9 GB', 'مکالمه طبیعی', 'Natural conversation'),
      ],
      mouse: [
        model('llava:7b', '4.7 GB', 'تشخیص خوب عناصر صفحه', 'Good screen element recognition'),
        model('llama3.2-vision:11b', '7.9 GB', 'دقت بالاتر در کنترل دسکتاپ', 'Higher accuracy for desktop control'),
      ],
      fast: [
        model('llama3.2:3b', '2.0 GB', 'پاسخ سریع با کیفیت خوب', 'Fast replies with good quality'),
        model('qwen2.5:3b', '1.9 GB', 'فارسی سریع', 'Fast Persian'),
      ],
    };
  }
  return {
    chat: [
      model('qwen2.5:14b', '9.0 GB', 'کیفیت بالا برای سیستم‌های قوی', 'High quality for strong systems'),
      model('llama3.1:8b', '4.9 GB', 'سریع‌تر و سبک‌تر', 'Faster and lighter'),
      model('gemma2:27b', '16 GB', 'حداکثر کیفیت روی ۳۲ گیگ رم یا بیشتر', 'Maximum quality on 32 GB+ RAM'),
    ],
    coding: [
      model('qwen2.5-coder:14b', '9.0 GB', 'بهترین انتخاب کدنویسی', 'Best coding choice'),
      model('qwen2.5-coder:32b', '20 GB', 'برای پروژه‌های بزرگ و سیستم خیلی قوی', 'For large projects and very strong systems'),
    ],
    live: [
      model('qwen2.5:7b', '4.7 GB', 'سریع و روان برای Live', 'Fast and fluent for Live'),
      model('qwen2.5:14b', '9.0 GB', 'پاسخ‌های دقیق‌تر', 'More precise answers'),
    ],
    mouse: [
      model('llama3.2-vision:11b', '7.9 GB', 'دقت بالا در کنترل صفحه', 'High accuracy screen control'),
      model('llava:13b', '8.0 GB', 'گزینه جایگزین با دقت خوب', 'Alternative with good accuracy'),
    ],
    fast: [
      model('llama3.2:3b', '2.0 GB', 'پاسخ فوری', 'Instant replies'),
      model('qwen2.5:3b', '1.9 GB', 'فارسی سریع', 'Fast Persian'),
    ],
  };
}

async function getSystemInfo() {
  const cpus = os.cpus() || [];
  const cpu = cpus[0] ? String(cpus[0].model || '').trim() : 'Unknown CPU';
  const cores = cpus.length || 1;
  const ramGB = +(os.totalmem() / 1073741824).toFixed(1);
  const freeRamGB = +(os.freemem() / 1073741824).toFixed(1);
  const gpus = await gpuInfo();
  const vramGB = +Math.max(0, ...gpus.map(g => g.vramMB / 1024)).toFixed(1);
  const tier = ramGB >= 32 ? 'ultra' : ramGB >= 16 ? 'high' : ramGB >= 8 ? 'mid' : 'low';
  return {
    ok: true,
    platform: process.platform,
    arch: process.arch,
    os: `${os.type()} ${os.release()}`,
    cpu, cores, ramGB, freeRamGB,
    gpus, vramGB,
    tier,
    recommendations: recommendations(tier, ramGB, vramGB),
  };
}

module.exports = { getSystemInfo };
