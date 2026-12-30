/**
 * lobbyTheme11Lang.ts
 * Part 8: Topic-Matched Dynamic Color Palettes & 100% Complete 11-Language Lobby/Loader Dictionary
 * Languages: ar, en, es, fr, de, pt, tr, ja, ko, zh, hi
 * Auto RTL/LTR mirroring via document.documentElement.dir + CSS logical properties.
 */

export const LOBBY_LANG_CODES = ['ar', 'en', 'es', 'fr', 'de', 'pt', 'tr', 'ja', 'ko', 'zh', 'hi'] as const;
export type LobbyLangCode = (typeof LOBBY_LANG_CODES)[number];

export interface TopicPalette {
  id: 'stadium' | 'city' | 'cyberpunk' | 'desert' | 'island' | 'arena';
  primary: string;
  secondary: string;
  glow: string;
  bgTint: string;
}

export const TOPIC_PALETTES: Record<TopicPalette['id'], TopicPalette> = {
  stadium: {
    id: 'stadium',
    primary: '#10B981',
    secondary: '#F59E0B',
    glow: 'rgba(16, 185, 129, 0.36)',
    bgTint: 'rgba(6, 78, 59, 0.32)',
  },
  city: {
    id: 'city',
    primary: '#EF4444',
    secondary: '#F97316',
    glow: 'rgba(239, 68, 68, 0.36)',
    bgTint: 'rgba(127, 29, 29, 0.28)',
  },
  cyberpunk: {
    id: 'cyberpunk',
    primary: '#06B6D4',
    secondary: '#EC4899',
    glow: 'rgba(6, 182, 212, 0.38)',
    bgTint: 'rgba(22, 78, 99, 0.34)',
  },
  desert: {
    id: 'desert',
    primary: '#D97706',
    secondary: '#1D4ED8',
    glow: 'rgba(217, 119, 6, 0.36)',
    bgTint: 'rgba(120, 53, 15, 0.32)',
  },
  island: {
    id: 'island',
    primary: '#14B8A6',
    secondary: '#FB7185',
    glow: 'rgba(20, 184, 166, 0.36)',
    bgTint: 'rgba(17, 94, 89, 0.32)',
  },
  arena: {
    id: 'arena',
    primary: '#F97316',
    secondary: '#38BDF8',
    glow: 'rgba(249, 115, 22, 0.36)',
    bgTint: 'rgba(124, 45, 18, 0.3)',
  },
};

export interface LobbyTranslationPack {
  nativeName: string;
  dir: 'ltr' | 'rtl';
  playMatch: string;
  locker: string;
  mapWeather: string;
  garageLoadout: string;
  photoMode: string;
  squad: string;
  modeSolo: string;
  modeCoop: string;
  modeFreeRoam: string;
  audioOn: string;
  audioOff: string;
  pause: string;
  resume: string;
  restart: string;
  hubReturn: string;
  loadingStatus: string;
  wave: string;
  best: string;
  pausedTitle: string;
  pausedHint: string;
  matchComplete: string;
  score: string;
  elim: string;
  health: string;
  stamina: string;
  loadout: string;
  balanced: string;
  scout: string;
  heavy: string;
  ready: string;
  ctrlMove: string;
  ctrlVehicle: string;
  ctrlCamera: string;
  ctrlAction: string;
  topics: Record<TopicPalette['id'], string>;
}

export const LOBBY_DICTIONARY_11: Record<LobbyLangCode, LobbyTranslationPack> = {
  ar: {
    nativeName: 'العربية',
    dir: 'rtl',
    playMatch: 'ابدأ المباراة',
    locker: 'الخزانة / المظهر',
    mapWeather: 'الخريطة / الطقس',
    garageLoadout: 'المرآب / العتاد',
    photoMode: 'وضع التصوير',
    squad: 'رمز الفريق',
    modeSolo: 'فردي',
    modeCoop: 'غرفة تعاونية',
    modeFreeRoam: 'تجوال حر',
    audioOn: 'الصوت مفعل',
    audioOff: 'الصوت مغلق',
    pause: 'إيقاف',
    resume: 'استئناف',
    restart: 'إعادة المباراة',
    hubReturn: 'العودة للردهة',
    loadingStatus: 'جارٍ تجهيز العالم والإضاءة...',
    wave: 'الجولة',
    best: 'الأفضل',
    pausedTitle: 'متوقف مؤقتاً',
    pausedHint: 'اضبط الفيزياء والكاميرا مباشرة أثناء التوقف.',
    matchComplete: 'انتهت المباراة',
    score: 'النقاط',
    elim: 'الإنجازات',
    health: 'الصحة',
    stamina: 'اللياقة',
    loadout: 'العتاد',
    balanced: 'متوازن',
    scout: 'سريع',
    heavy: 'قوي',
    ready: 'جاهز',
    ctrlMove: 'WASD حركة',
    ctrlVehicle: 'F مركبة',
    ctrlCamera: 'C كاميرا',
    ctrlAction: 'SPACE تنفيذ',
    topics: {
      stadium: 'ملعب بطولة',
      city: 'مدينة حية',
      cyberpunk: 'سايبر نيون',
      desert: 'صحراء الرياض',
      island: 'جزيرة ساحلية',
      arena: 'ساحة قتال',
    },
  },
  en: {
    nativeName: 'English',
    dir: 'ltr',
    playMatch: 'PLAY MATCH',
    locker: 'Locker / Skin',
    mapWeather: 'Map / Weather',
    garageLoadout: 'Garage / Loadout',
    photoMode: 'Photo Mode',
    squad: 'Squad Code',
    modeSolo: 'Solo',
    modeCoop: 'Co-Op Room',
    modeFreeRoam: 'Free Roam',
    audioOn: 'Audio On',
    audioOff: 'Audio Off',
    pause: 'Pause',
    resume: 'Resume',
    restart: 'Restart Match',
    hubReturn: 'Return to Hub',
    loadingStatus: 'Loading World & Shaders...',
    wave: 'Wave',
    best: 'Best',
    pausedTitle: 'Paused',
    pausedHint: 'Tune speed, gravity, and camera live anytime.',
    matchComplete: 'Match Complete',
    score: 'Score',
    elim: 'Highlights',
    health: 'Health',
    stamina: 'Stamina',
    loadout: 'Loadout',
    balanced: 'Balanced',
    scout: 'Scout',
    heavy: 'Heavy',
    ready: 'Ready',
    ctrlMove: 'WASD Move',
    ctrlVehicle: 'F Vehicle',
    ctrlCamera: 'C Camera',
    ctrlAction: 'SPACE Action',
    topics: {
      stadium: 'Championship Stadium',
      city: 'Living City',
      cyberpunk: 'Neon Cyberpunk',
      desert: 'Golden Desert',
      island: 'Coastal Island',
      arena: 'Tactical Arena',
    },
  },
  es: {
    nativeName: 'Español',
    dir: 'ltr',
    playMatch: 'JUGAR PARTIDA',
    locker: 'Armario / Aspecto',
    mapWeather: 'Mapa / Clima',
    garageLoadout: 'Garaje / Equipo',
    photoMode: 'Modo Foto',
    squad: 'Código Sala',
    modeSolo: 'Solo',
    modeCoop: 'Sala Co-Op',
    modeFreeRoam: 'Libre',
    audioOn: 'Audio Sí',
    audioOff: 'Audio No',
    pause: 'Pausa',
    resume: 'Reanudar',
    restart: 'Reiniciar',
    hubReturn: 'Volver al Inicio',
    loadingStatus: 'Cargando mundo y luces...',
    wave: 'Ronda',
    best: 'Mejor',
    pausedTitle: 'En pausa',
    pausedHint: 'Ajusta física y cámara en tiempo real.',
    matchComplete: 'Partida Terminada',
    score: 'Puntos',
    elim: 'Logros',
    health: 'Salud',
    stamina: 'Energía',
    loadout: 'Equipo',
    balanced: 'Equilibrado',
    scout: 'Ágil',
    heavy: 'Pesado',
    ready: 'Listo',
    ctrlMove: 'WASD Mover',
    ctrlVehicle: 'F Vehículo',
    ctrlCamera: 'C Cámara',
    ctrlAction: 'SPACE Acción',
    topics: {
      stadium: 'Estadio de Campeonato',
      city: 'Ciudad Viva',
      cyberpunk: 'Neón Cyberpunk',
      desert: 'Desierto Dorado',
      island: 'Isla Costera',
      arena: 'Arena Táctica',
    },
  },
  fr: {
    nativeName: 'Français',
    dir: 'ltr',
    playMatch: 'JOUER',
    locker: 'Casier / Tenue',
    mapWeather: 'Carte / Météo',
    garageLoadout: 'Garage / Équipement',
    photoMode: 'Mode Photo',
    squad: 'Code Équipe',
    modeSolo: 'Solo',
    modeCoop: 'Salon Co-Op',
    modeFreeRoam: 'Exploration',
    audioOn: 'Son Activé',
    audioOff: 'Son Coupé',
    pause: 'Pause',
    resume: 'Reprendre',
    restart: 'Recommencer',
    hubReturn: 'Retour Accueil',
    loadingStatus: 'Chargement du monde et des ombres...',
    wave: 'Vague',
    best: 'Record',
    pausedTitle: 'En pause',
    pausedHint: 'Ajustez la physique et la caméra en direct.',
    matchComplete: 'Match Terminé',
    score: 'Score',
    elim: 'Actions',
    health: 'Santé',
    stamina: 'Endurance',
    loadout: 'Équipement',
    balanced: 'Équilibré',
    scout: 'Rapide',
    heavy: 'Lourd',
    ready: 'Prêt',
    ctrlMove: 'WASD Bouger',
    ctrlVehicle: 'F Véhicule',
    ctrlCamera: 'C Caméra',
    ctrlAction: 'SPACE Action',
    topics: {
      stadium: 'Stade de Championnat',
      city: 'Ville Vivante',
      cyberpunk: 'Néon Cyberpunk',
      desert: 'Désert Doré',
      island: 'Île Côtière',
      arena: 'Arène Tactique',
    },
  },
  de: {
    nativeName: 'Deutsch',
    dir: 'ltr',
    playMatch: 'MATCH STARTEN',
    locker: 'Spind / Skin',
    mapWeather: 'Karte / Wetter',
    garageLoadout: 'Garage / Ausrüstung',
    photoMode: 'Fotomodus',
    squad: 'Team-Code',
    modeSolo: 'Solo',
    modeCoop: 'Co-Op Raum',
    modeFreeRoam: 'Freie Fahrt',
    audioOn: 'Ton An',
    audioOff: 'Ton Aus',
    pause: 'Pause',
    resume: 'Weiter',
    restart: 'Neu starten',
    hubReturn: 'Zur Lobby',
    loadingStatus: 'Welt & Shader werden geladen...',
    wave: 'Welle',
    best: 'Bestwert',
    pausedTitle: 'Pausiert',
    pausedHint: 'Physik und Kamera live anpassen.',
    matchComplete: 'Match Beendet',
    score: 'Punkte',
    elim: 'Aktionen',
    health: 'Leben',
    stamina: 'Ausdauer',
    loadout: 'Ausrüstung',
    balanced: 'Ausgeglichen',
    scout: 'Schnell',
    heavy: 'Schwer',
    ready: 'Bereit',
    ctrlMove: 'WASD Laufen',
    ctrlVehicle: 'F Fahrzeug',
    ctrlCamera: 'C Kamera',
    ctrlAction: 'SPACE Aktion',
    topics: {
      stadium: 'Meisterschafts-Stadion',
      city: 'Lebendige Stadt',
      cyberpunk: 'Neon-Cyberpunk',
      desert: 'Goldene Wüste',
      island: 'Küsteninsel',
      arena: 'Taktik-Arena',
    },
  },
  pt: {
    nativeName: 'Português',
    dir: 'ltr',
    playMatch: 'JOGAR PARTIDA',
    locker: 'Vestiário / Skin',
    mapWeather: 'Mapa / Clima',
    garageLoadout: 'Garagem / Kit',
    photoMode: 'Modo Foto',
    squad: 'Código Sala',
    modeSolo: 'Solo',
    modeCoop: 'Sala Co-Op',
    modeFreeRoam: 'Livre',
    audioOn: 'Áudio Ligado',
    audioOff: 'Áudio Mudo',
    pause: 'Pausar',
    resume: 'Retomar',
    restart: 'Reiniciar',
    hubReturn: 'Voltar ao Hub',
    loadingStatus: 'Carregando mundo e luzes...',
    wave: 'Rodada',
    best: 'Recorde',
    pausedTitle: 'Pausado',
    pausedHint: 'Ajuste física e câmera ao vivo.',
    matchComplete: 'Fim de Jogo',
    score: 'Pontos',
    elim: 'Destaques',
    health: 'Vida',
    stamina: 'Fôlego',
    loadout: 'Kit',
    balanced: 'Equilibrado',
    scout: 'Ágil',
    heavy: 'Pesado',
    ready: 'Pronto',
    ctrlMove: 'WASD Mover',
    ctrlVehicle: 'F Veículo',
    ctrlCamera: 'C Câmera',
    ctrlAction: 'SPACE Ação',
    topics: {
      stadium: 'Estádio de Campeonato',
      city: 'Cidade Viva',
      cyberpunk: 'Neon Cyberpunk',
      desert: 'Deserto Dourado',
      island: 'Ilha Costeira',
      arena: 'Arena Tática',
    },
  },
  tr: {
    nativeName: 'Türkçe',
    dir: 'ltr',
    playMatch: 'MAÇA BAŞLA',
    locker: 'Dolap / Görünüm',
    mapWeather: 'Harita / Hava',
    garageLoadout: 'Garaj / Ekipman',
    photoMode: 'Fotoğraf Modu',
    squad: 'Takım Kodu',
    modeSolo: 'Tekli',
    modeCoop: 'Co-Op Oda',
    modeFreeRoam: 'Serbest Gezinti',
    audioOn: 'Ses Açık',
    audioOff: 'Ses Kapalı',
    pause: 'Duraklat',
    resume: 'Devam Et',
    restart: 'Yeniden Başla',
    hubReturn: 'Lobiye Dön',
    loadingStatus: 'Dünya ve ışıklar yükleniyor...',
    wave: 'Tur',
    best: 'En İyi',
    pausedTitle: 'Duraklatıldı',
    pausedHint: 'Fizik ve kamerayı anlık ayarlayın.',
    matchComplete: 'Maç Bitti',
    score: 'Skor',
    elim: 'Hareketler',
    health: 'Sağlık',
    stamina: 'Dayanıklılık',
    loadout: 'Ekipman',
    balanced: 'Dengeli',
    scout: 'Hızlı',
    heavy: 'Ağır',
    ready: 'Hazır',
    ctrlMove: 'WASD Hareket',
    ctrlVehicle: 'F Araç',
    ctrlCamera: 'C Kamera',
    ctrlAction: 'SPACE Eylem',
    topics: {
      stadium: 'Şampiyonluk Stadı',
      city: 'Canlı Şehir',
      cyberpunk: 'Neon Cyberpunk',
      desert: 'Altın Çöl',
      island: 'Sahil Adası',
      arena: 'Taktik Arena',
    },
  },
  ja: {
    nativeName: '日本語',
    dir: 'ltr',
    playMatch: 'マッチ開始',
    locker: 'ロッカー / スキン',
    mapWeather: 'マップ / 天候',
    garageLoadout: 'ガレージ / 装備',
    photoMode: 'フォトモード',
    squad: 'ルームコード',
    modeSolo: 'ソロ',
    modeCoop: '協力ルーム',
    modeFreeRoam: 'フリーローム',
    audioOn: '音声オン',
    audioOff: '音声オフ',
    pause: '一時停止',
    resume: '再開',
    restart: 'リスタート',
    hubReturn: 'ロビーへ戻る',
    loadingStatus: 'ワールドとシェーダーを読込中...',
    wave: 'ウェーブ',
    best: 'ベスト',
    pausedTitle: '一時停止中',
    pausedHint: '物理やカメラをリアルタイムで調整できます。',
    matchComplete: '試合終了',
    score: 'スコア',
    elim: '実績',
    health: '体力',
    stamina: 'スタミナ',
    loadout: '装備',
    balanced: 'バランス',
    scout: 'スピード',
    heavy: 'ヘビー',
    ready: '準備完了',
    ctrlMove: 'WASD 移動',
    ctrlVehicle: 'F 車両',
    ctrlCamera: 'C カメラ',
    ctrlAction: 'SPACE アクション',
    topics: {
      stadium: 'スタジアム',
      city: 'リアルシティ',
      cyberpunk: 'サイバーネオン',
      desert: '砂漠ハイウェイ',
      island: 'トロピカル島',
      arena: 'タクティカルアリーナ',
    },
  },
  ko: {
    nativeName: '한국어',
    dir: 'ltr',
    playMatch: '매치 시작',
    locker: '라커 / 스킨',
    mapWeather: '맵 / 날씨',
    garageLoadout: '차고 / 장비',
    photoMode: '포토 모드',
    squad: '스쿼드 코드',
    modeSolo: '솔로',
    modeCoop: '협동 방',
    modeFreeRoam: '자유 주행',
    audioOn: '오디오 켜짐',
    audioOff: '오디오 꺼짐',
    pause: '일시정지',
    resume: '계속하기',
    restart: '다시 시작',
    hubReturn: '로비로 돌아가기',
    loadingStatus: '월드 및 셰이더 로딩 중...',
    wave: '라운드',
    best: '최고',
    pausedTitle: '일시정지됨',
    pausedHint: '물리와 카메라를 실시간으로 조정할 수 있습니다.',
    matchComplete: '경기 종료',
    score: '점수',
    elim: '기록',
    health: '체력',
    stamina: '스태미나',
    loadout: '장비',
    balanced: '밸런스',
    scout: '스피드',
    heavy: '헤비',
    ready: '준비됨',
    ctrlMove: 'WASD 이동',
    ctrlVehicle: 'F 차량',
    ctrlCamera: 'C 카메라',
    ctrlAction: 'SPACE 액션',
    topics: {
      stadium: '챔피언십 스타디움',
      city: '리빙 시티',
      cyberpunk: '네온 사이버펑크',
      desert: '황금 사막',
      island: '해안 섬',
      arena: '전술 아레나',
    },
  },
  zh: {
    nativeName: '中文',
    dir: 'ltr',
    playMatch: '开始比赛',
    locker: '衣柜 / 外观',
    mapWeather: '地图 / 天气',
    garageLoadout: '车库 / 装备',
    photoMode: '拍照模式',
    squad: '小队房间码',
    modeSolo: '单人模式',
    modeCoop: '联机房间',
    modeFreeRoam: '自由漫游',
    audioOn: '声音开启',
    audioOff: '声音静音',
    pause: '暂停',
    resume: '继续游戏',
    restart: '重新开始',
    hubReturn: '返回大厅',
    loadingStatus: '正在加载场景与着色器...',
    wave: '回合',
    best: '最佳',
    pausedTitle: '已暂停',
    pausedHint: '可随时实时调整物理与镜头参数。',
    matchComplete: '比赛结束',
    score: '得分',
    elim: '精彩',
    health: '生命',
    stamina: '体力',
    loadout: '装备',
    balanced: '均衡',
    scout: '敏捷',
    heavy: '重装',
    ready: '就绪',
    ctrlMove: 'WASD 移动',
    ctrlVehicle: 'F 载具',
    ctrlCamera: 'C 镜头',
    ctrlAction: 'SPACE 动作',
    topics: {
      stadium: '冠军体育场',
      city: '活力都市',
      cyberpunk: '赛博霓虹',
      desert: '金色沙漠',
      island: '海岸岛屿',
      arena: '战术竞技场',
    },
  },
  hi: {
    nativeName: 'हिन्दी',
    dir: 'ltr',
    playMatch: 'मैच शुरू करें',
    locker: 'लॉकर / स्किन',
    mapWeather: 'मैप / मौसम',
    garageLoadout: 'गैराज / लोडआउट',
    photoMode: 'फोटो मोड',
    squad: 'स्क्वाड कोड',
    modeSolo: 'सोलो',
    modeCoop: 'को-ऑप रूम',
    modeFreeRoam: 'फ्री रोम',
    audioOn: 'आवाज़ चालू',
    audioOff: 'आवाज़ बंद',
    pause: 'रोकें',
    resume: 'जारी रखें',
    restart: 'फिर से शुरू',
    hubReturn: 'हब पर लौटें',
    loadingStatus: 'दुनिया और लाइटिंग लोड हो रही है...',
    wave: 'दौर',
    best: 'सर्वश्रेष्ठ',
    pausedTitle: 'रुका हुआ',
    pausedHint: 'फ़िज़िक्स और कैमरा को लाइव बदलें।',
    matchComplete: 'मैच समाप्त',
    score: 'स्कोर',
    elim: 'उपलब्धियां',
    health: 'सेहत',
    stamina: 'ऊर्जा',
    loadout: 'लोडआउट',
    balanced: 'संतुलित',
    scout: 'तेज़',
    heavy: 'भारी',
    ready: 'तैयार',
    ctrlMove: 'WASD चलें',
    ctrlVehicle: 'F वाहन',
    ctrlCamera: 'C कैमरा',
    ctrlAction: 'SPACE एक्शन',
    topics: {
      stadium: 'चैंपियनशिप स्टेडियम',
      city: 'जीवंत शहर',
      cyberpunk: 'नियॉन साइबरपंक',
      desert: 'सुनहरा रेगिस्तान',
      island: 'तटीय द्वीप',
      arena: 'टैक्टिकल एरिना',
    },
  },
};

export function resolveTopicPalette(hint: string): TopicPalette {
  const s = (hint || '').toLowerCase();
  if (/stadium|football|soccer|pitch|goal|fc|fifa|ملعب|كرة|قدم/.test(s)) return TOPIC_PALETTES.stadium;
  if (/cyber|neon|blade|synth|sci-fi|سايبر|نيون/.test(s)) return TOPIC_PALETTES.cyberpunk;
  if (/desert|dune|oasis|sahara|riyadh|صحراء|كثبان|هجولة/.test(s)) return TOPIC_PALETTES.desert;
  if (/island|beach|ocean|harbor|boat|tropical|جزيرة|بحر|شاطئ/.test(s)) return TOPIC_PALETTES.island;
  if (/arena|combat|shoot|battle|tactical|parkour|قتال|ساحة/.test(s)) return TOPIC_PALETTES.arena;
  return TOPIC_PALETTES.city;
}

/**
 * Generates an inline JS helper bundled into game HTML for instant 11-language switching,
 * RTL/LTR mirroring, topic palette theming, mode selection, and garage tray toggle.
 */
export function buildLobbyI18nInlineScript(): string {
  const dictJson = JSON.stringify(LOBBY_DICTIONARY_11);
  const palettesJson = JSON.stringify(TOPIC_PALETTES);
  return `<script data-endlock-lobby-i18n="1">
(function() {
  var DICT = ${dictJson};
  var PALETTES = ${palettesJson};
  function detectTopicId() {
    var wt = String((window.TDD && window.TDD.worldType) || (window.GameConfig && window.GameConfig.worldType) || '').toLowerCase();
    if (PALETTES[wt]) return wt;
    var title = String((window.TDD && window.TDD.title) || document.title || '').toLowerCase();
    if (/stadium|football|soccer|fc|ملعب|كرة/.test(title)) return 'stadium';
    if (/cyber|neon|سايبر|نيون/.test(title)) return 'cyberpunk';
    if (/desert|dune|riyadh|صحراء|هجولة/.test(title)) return 'desert';
    if (/island|beach|boat|جزيرة|بحر/.test(title)) return 'island';
    if (/arena|combat|shoot|قتال/.test(title)) return 'arena';
    return 'city';
  }
  function applyTopicPalette(topicId) {
    var pal = PALETTES[topicId] || PALETTES.city;
    var r = document.documentElement;
    r.style.setProperty('--endlock-primary', pal.primary);
    r.style.setProperty('--endlock-secondary', pal.secondary);
    r.style.setProperty('--endlock-glow', pal.glow);
    r.style.setProperty('--endlock-tint', pal.bgTint);
    return pal;
  }
  function applyLobbyLang(code) {
    var lang = DICT[code] ? code : 'en';
    var p = DICT[lang];
    var topicId = detectTopicId();
    applyTopicPalette(topicId);
    document.documentElement.lang = lang;
    document.documentElement.dir = p.dir;
    window.__ENDLOCK_ACTIVE_LANG__ = lang;
    var setText = function(id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    setText('btn-play', p.playMatch);
    setText('lbl-locker', p.locker);
    setText('lbl-forge', p.mapWeather);
    setText('lbl-loadout', p.garageLoadout);
    setText('lbl-photo', p.photoMode);
    setText('lbl-squad', p.squad);
    setText('lbl-topic-badge', p.topics[topicId] || p.topics.city);
    setText('lbl-mode-solo', p.modeSolo);
    setText('lbl-mode-coop', p.modeCoop);
    setText('lbl-mode-free', p.modeFreeRoam);
    setText('lbl-loadout-head', p.loadout);
    setText('lbl-loadout-balanced', p.balanced);
    setText('lbl-loadout-scout', p.scout);
    setText('lbl-loadout-heavy', p.heavy);
    setText('btn-pause', p.pause);
    setText('btn-resume', p.resume);
    setText('btn-restart', p.restart);
    setText('btn-hub-return', p.hubReturn);
    setText('lbl-paused-title', p.pausedTitle);
    setText('lbl-paused-hint', p.pausedHint);
    setText('end-title', p.matchComplete);
    setText('lbl-end-score', p.score);
    setText('lbl-end-elim', p.elim);
    setText('lbl-end-best', p.best);
    setText('lbl-hp', p.health);
    setText('lbl-stamina', p.stamina);
    setText('gel-status', p.loadingStatus);
    setText('gel-c1', p.ctrlMove);
    setText('gel-c2', p.ctrlVehicle);
    setText('gel-c3', p.ctrlCamera);
    setText('gel-c4', p.ctrlAction);
    var isMutedNow = Boolean(window.GameAudioShaders && window.GameAudioShaders.isMuted && window.GameAudioShaders.isMuted());
    var muteEl = document.getElementById('btn-mute');
    if (muteEl) muteEl.textContent = isMutedNow ? p.audioOff : p.audioOn;
    var hubMuteEl = document.getElementById('btn-hub-mute');
    if (hubMuteEl) hubMuteEl.textContent = isMutedNow ? p.audioOff : p.audioOn;
    var sel = document.getElementById('lang-select');
    if (sel && sel.value !== lang) sel.value = lang;
    var hudWave = document.getElementById('hud-wave');
    if (hudWave) hudWave.textContent = p.wave + ' ' + ((window.__ENDLOCK_WAVE__ || 1));
    var hudBest = document.getElementById('hud-best');
    if (hudBest) hudBest.textContent = p.best + ' ' + ((window.__ENDLOCK_BEST__ || 0));
    try { localStorage.setItem('endlock_lang_v1', lang); } catch (_e) {}
    return p;
  }
  window.__ENDLOCK_LOBBY_I18N__ = { DICT: DICT, PALETTES: PALETTES, detectTopicId: detectTopicId, applyTopicPalette: applyTopicPalette, applyLobbyLang: applyLobbyLang };
  function wireLobbyControls() {
    var saved = 'en';
    try {
      var ls = localStorage.getItem('endlock_lang_v1');
      if (ls && DICT[ls]) saved = ls;
      else {
        var nav = String((navigator && navigator.language) || 'en').toLowerCase().slice(0, 2);
        if (DICT[nav]) saved = nav;
      }
    } catch (_e) {}
    applyLobbyLang(saved);
    var sel = document.getElementById('lang-select');
    if (sel && !sel.__i18nBound) {
      sel.__i18nBound = true;
      sel.addEventListener('change', function() { applyLobbyLang(sel.value); });
    }
    var hubMute = document.getElementById('btn-hub-mute');
    if (hubMute && !hubMute.__hmBound) {
      hubMute.__hmBound = true;
      hubMute.addEventListener('click', function() {
        var next = !(window.GameAudioShaders && window.GameAudioShaders.isMuted && window.GameAudioShaders.isMuted());
        window.__ENDLOCK_MUTED__ = next;
        if (window.GameAudioShaders && window.GameAudioShaders.setMuted) window.GameAudioShaders.setMuted(next);
        if (window.__ENDLOCK_IMAX_BUS__ && window.__ENDLOCK_IMAX_BUS__.master) window.__ENDLOCK_IMAX_BUS__.master.gain.value = next ? 0 : 0.85;
        applyLobbyLang(window.__ENDLOCK_ACTIVE_LANG__ || 'en');
      });
    }
    var modeBtns = document.querySelectorAll('[data-game-mode]');
    for (var mi = 0; mi < modeBtns.length; mi++) {
      (function(btn) {
        if (btn.__modeBound) return;
        btn.__modeBound = true;
        btn.addEventListener('click', function() {
          window.__ENDLOCK_SELECTED_MODE__ = btn.getAttribute('data-game-mode') || 'solo';
          var all = document.querySelectorAll('[data-game-mode]');
          for (var j = 0; j < all.length; j++) {
            all[j].setAttribute('data-active', all[j] === btn ? '1' : '0');
          }
        });
      })(modeBtns[mi]);
    }
    var loadoutToggle = document.getElementById('btn-loadout');
    if (loadoutToggle && !loadoutToggle.__loBound) {
      loadoutToggle.__loBound = true;
      loadoutToggle.addEventListener('click', function() {
        var tray = document.getElementById('garage-loadout-tray');
        if (!tray) return;
        var isHidden = tray.style.display === 'none' || tray.classList.contains('hidden');
        tray.classList.toggle('hidden', !isHidden);
        tray.style.display = isHidden ? 'block' : 'none';
      });
    }
    var photoBtn = document.getElementById('btn-photo-mode');
    if (photoBtn && !photoBtn.__pmBound) {
      photoBtn.__pmBound = true;
      photoBtn.addEventListener('click', function() {
        if (window.__ENDLOCK_MICRO_POLISH__ && window.__ENDLOCK_MICRO_POLISH__.toggleCinemaPhotoMode) {
          window.__ENDLOCK_MICRO_POLISH__.toggleCinemaPhotoMode();
        }
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireLobbyControls);
  else wireLobbyControls();
})();
</script>`;
}
