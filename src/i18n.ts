export type Language = 'en' | 'ru';

export interface Translations {
  brandTitle: string;
  loaderTitle: string;
  loaderText: string;
  engineErrorTitle: string;
  engineErrorText: string;
  engineErrorReload: string;
  turnWhite: string;
  turnBlack: string;
  checkSuffix: string;
  aiSuffix: string;
  checkmateWhiteWins: string;
  checkmateBlackWins: string;
  stalemateDraw: string;
  drawInsufficientMaterial: string;
  drawFiftyMoveRule: string;
  drawThreefoldRepetition: string;
  drawFivefoldRepetition: string;
  drawSeventyFiveMoveRule: string;
  btnClaimDraw: string;
  btnClaimDrawByIntendedMove: string;
  playingAsWhite: string;
  playingAsBlack: string;
  btnPlayAsWhite: string;
  btnPlayAsBlack: string;
  btnAiMove: string;
  btnNewGame: string;
  btnUndo: string;
  moveHistoryTitle: string;
  moveHistoryEmpty: string;
  expandHistory: string;
  collapseHistory: string;
  moveNumber: string;
  cameraViews: string;
  cameraViewsSub: string;
  camPlayer: string;
  camTop: string;
  camSide: string;
  camWide: string;
  zoomIn: string;
  zoomOut: string;
  soundDisplay: string;
  soundOn: string;
  soundMuted: string;
  hideUI: string;
  showUI: string;
  controlsMobile: string;
  closeMobile: string;
  gameActions: string;
  mobileTouchHint: string;
  controlsHint: string;
  capturedPrefix: string;
  capturedWhite: string;
  capturedBlack: string;
  checkmateBannerOrnament: string;
  checkmateTitle: string;
  checkmateWhiteTriumphs: string;
  checkmateBlackTriumphs: string;
  replayKingFall: string;
  dismiss: string;
  langToggleTitle: string;

  // New features: Time Controls & Clocks
  timeControl: string;
  bullet: string;
  blitz: string;
  rapid: string;
  classical: string;
  untimed: string;
  timeOutWhiteWins: string;
  timeOutBlackWins: string;
  whiteClockLabel: string;
  blackClockLabel: string;

  // Game Variants: Standard & Chess960
  gameVariant: string;
  variantStandard: string;
  variant960: string;
  chess960Layout: string;

  // AI Difficulty Levels
  difficulty: string;
  diffNovice: string;
  diffBeginner: string;
  diffIntermediate: string;
  diffAdvanced: string;
  diffMaster: string;
  diffLegend: string;

  // Check Laser Threat
  checkThreat: string;

  // Board Stone Textures
  boardTextureLabel: string;
  notationStyle: string;
  notationGothic: string;
  notationStandard: string;
  textureObsidian: string;
  textureAbbey: string;
  textureMossy: string;

  // Unified Sanctum Drawer Menu
  menuButton: string;
  menuTitle: string;
  matchSettings: string;
  promotionLabel: string;
  promotionChoosePrompt: string;
  promoQueen: string;
  promoRook: string;
  promoBishop: string;
  promoKnight: string;
  savedGameRestored: string;
  exportPgn: string;
  themeToggleTitle: string;
  themeSanctum: string;
  themeDarkGold: string;
  controlsGuideTitle: string;

  // Interactive History Navigation & Last Move
  returnToLiveGame: string;
  previewingMovePrefix: string;
  whitePiece: string;
  blackPiece: string;

  // Cathedral Cinematic Tour
  skipTour: string;
  cathedralTour: string;

  // Sanctum Menu Category Tabs
  tabGame: string;
  tabBoard: string;
  tabCamera: string;
  tabAudio: string;
  quickActions: string;
  // i18n completeness: formerly hardcoded strings
  clocksAriaLabel: string;
  camZoomGroupLabel: string;
  zoomLabel: string;
  titleSideToggle: string;
  titleAiMove: string;
  titleReset: string;
  titleCamPlayer: string;
  titleCamTop: string;
  titleCamSide: string;
  titleCamWide: string;
  titleSoundToggle: string;
  titleHideUi: string;
  textureObsidianDesc: string;
  textureAbbeyDesc: string;
  textureMossyDesc: string;
  stoneMaterialHint: string;
  keyRotLmb: string;
  rotDesc: string;
  keyPanRmb: string;
  panDesc: string;
  keyZoomKeys: string;
  zoomDesc: string;
  keyWasd: string;
  flyDesc: string;
  keyRf: string;
  liftDesc: string;
  keyH: string;
  hideUiDesc: string;
  evalBarAria: string;
  copyFen: string;
  fenCopied: string;
  volumeLabel: string;
  volumeAriaLabel: string;
  renderQualityLabel: string;
  qualityLow: string;
  qualityMedium: string;
  qualityHigh: string;
  btnHint: string;
  keyboardShortcuts: string;
  // Statistics & Elo rating card
  statsTitle: string;
  statsRating: string;
  statsRecord: string;
  statsStreak: string;
  statsBestStreak: string;
  statsReset: string;
  statsCaption: string;
  statsNoGames: string;
  // Chess puzzles (mate in one)
  puzzleTitle: string;
  puzzleLoad: string;
  puzzleRestart: string;
  puzzleProgress: string;
  puzzleArmed: string;
  puzzleArmed2: string;
  puzzleSolved: string;
  puzzleTryAgain: string;
  moveInputLabel: string;
  moveInputPlaceholder: string;
  moveInputGo: string;
  moveInputIllegal: string;
  moveInputNotYourTurn: string;
  moveInputBusy: string;
  moveInputGameOver: string;
  moveInputNotClaimable: string;
  scriptMoveN: string;
  scriptMoveCustom: string;
  scriptStepNext: string;
  scriptStepDone: string;
  scriptStatusCustom: string;
  scriptStatusLoaded: string;
  loadCathedralOk: string;
  loadCathedralFail: string;
  loadPiece: string;
  pieceNamePawn: string;
  pieceNameRook: string;
  pieceNameKnight: string;
  pieceNameBishop: string;
  pieceNameQueen: string;
  pieceNameKing: string;
  minShort: string;
}

export const translations: Record<Language, Translations> = {
  en: {
    brandTitle: 'Wizard Chess',
    loaderTitle: 'Wizard Chess',
    loaderText: 'Summoning Sanctum Architecture & Sculpted Pieces…',
    engineErrorTitle: 'The sanctum could not be opened',
    engineErrorText: 'The 3D view stopped working (WebGL is unavailable or the graphics context was lost). Your game is saved automatically. Reload to continue.',
    engineErrorReload: 'Reload',
    turnWhite: 'White to Move',
    turnBlack: 'Black to Move',
    checkSuffix: ' (Check!)',
    aiSuffix: ' (AI)…',
    checkmateWhiteWins: 'Checkmate — White Wins',
    checkmateBlackWins: 'Checkmate — Black Wins',
    stalemateDraw: 'Stalemate — Draw',
    drawInsufficientMaterial: 'Draw — Insufficient Material',
    drawFiftyMoveRule: 'Draw — Fifty-Move Rule',
    drawThreefoldRepetition: 'Draw — Threefold Repetition',
    drawFivefoldRepetition: 'Draw — Fivefold Repetition',
    drawSeventyFiveMoveRule: 'Draw — Seventy-Five-Move Rule',
    btnClaimDraw: 'Claim Draw',
    btnClaimDrawByIntendedMove: 'Claim draw by this move',
    playingAsWhite: 'Playing as White',
    playingAsBlack: 'Playing as Black',
    btnPlayAsWhite: 'Play as White',
    btnPlayAsBlack: 'Play as Black',
    btnAiMove: 'AI Move',
    btnNewGame: 'New Game',
    btnUndo: 'Undo Move',
    moveHistoryTitle: 'Move History',
    moveHistoryEmpty: 'No moves played yet',
    expandHistory: 'Expand',
    collapseHistory: 'Collapse',
    moveNumber: '#',
    cameraViews: 'Camera Views',
    cameraViewsSub: 'Tap active view to flip',
    camPlayer: 'Player Cam',
    camTop: 'Overhead',
    camSide: 'Side',
    camWide: 'Cathedral',
    zoomIn: 'Zoom In (+)',
    zoomOut: 'Zoom Out (−)',
    soundDisplay: 'Sound & Display',
    soundOn: 'Sound: On',
    soundMuted: 'Sound: Muted',
    hideUI: 'Hide UI [H]',
    showUI: 'Show UI',
    controlsMobile: 'Controls',
    closeMobile: 'Close',
    gameActions: 'Game Actions',
    mobileTouchHint: 'Touch: Tap Piece to Move; 1-Finger Drag: Orbit; 2-Finger Drag: Pan; Pinch: Zoom',
    controlsHint: 'Controls: Click Piece to Move; Left-Drag: Orbit; Right-Drag: Pan; Scroll: Zoom; WASD + R/F: Fly Cam; H: Hide UI',
    capturedPrefix: 'Captured',
    capturedWhite: 'White',
    capturedBlack: 'Black',
    checkmateBannerOrnament: 'Sanctum judgment',
    checkmateTitle: 'Checkmate',
    checkmateWhiteTriumphs: 'White wins. The black king has fallen.',
    checkmateBlackTriumphs: 'Black wins. The white king has fallen.',
    replayKingFall: 'Replay King Fall',
    dismiss: 'Dismiss',
    langToggleTitle: 'Switch to Russian',

    timeControl: 'Time Control',
    bullet: 'Bullet',
    blitz: 'Blitz',
    rapid: 'Rapid',
    classical: 'Classical',
    untimed: 'Untimed',
    timeOutWhiteWins: 'Time Out — White Wins',
    timeOutBlackWins: 'Time Out — Black Wins',
    whiteClockLabel: 'White',
    blackClockLabel: 'Black',

    gameVariant: 'Variant',
    variantStandard: 'Standard',
    variant960: 'Fischer Random (Chess960)',
    chess960Layout: 'Chess960 #',

    difficulty: 'Difficulty',
    diffNovice: 'Novice',
    diffBeginner: 'Beginner',
    diffIntermediate: 'Intermediate',
    diffAdvanced: 'Advanced',
    diffMaster: 'Grandmaster',
    diffLegend: 'Legend',

    checkThreat: 'Check Threat!',
    boardTextureLabel: 'Board Stone',
    notationStyle: 'Board coordinates',
    notationGothic: 'Gothic glyphs',
    notationStandard: 'Standard a1–h8',
    textureObsidian: 'Polished Obsidian',
    textureAbbey: 'Weathered Abbey',
    textureMossy: 'Mossy Ruin',

    menuButton: 'Menu',
    menuTitle: 'Sanctum Menu',
    matchSettings: 'Match Settings',
    promotionLabel: 'Pawn promotion',
    promotionChoosePrompt: 'Choose the piece for your pawn',
    promoQueen: 'Queen',
    promoRook: 'Rook',
    promoBishop: 'Bishop',
    promoKnight: 'Knight',
    savedGameRestored: 'Game restored',
    exportPgn: 'Export PGN',
    themeToggleTitle: 'Switch color theme',
    themeSanctum: 'Theme: Sanctum',
    themeDarkGold: 'Theme: Dark Gold',
    controlsGuideTitle: 'Controls Guide',

    returnToLiveGame: 'Return to Live Game',
    previewingMovePrefix: 'Viewing Move',
    whitePiece: 'White',
    blackPiece: 'Black',

    skipTour: 'Skip tour',
    cathedralTour: 'Cathedral Tour',

    tabGame: 'Game',
    tabBoard: 'Board',
    tabCamera: 'Camera',
    tabAudio: 'Sound',
    quickActions: 'Quick Actions',
    // i18n completeness: formerly hardcoded strings
    clocksAriaLabel: 'Chess clocks',
    camZoomGroupLabel: 'Camera zoom',
    zoomLabel: 'Zoom:',
    titleSideToggle: 'Switch between Playing as White and Playing as Black',
    titleAiMove: 'Let the AI make the next move immediately',
    titleReset: 'Start a fresh game on the altar',
    titleCamPlayer: 'Player Camera (Click again to flip White / Black view)',
    titleCamTop: 'Overhead Board View (Click again to flip White / Black orientation)',
    titleCamSide: 'Side Profile View (Click again to switch East / West side)',
    titleCamWide: 'Wide Cathedral View (Click again to switch North Rose / South Narthex)',
    titleSoundToggle: 'Toggle Spatial 3D Audio (Mute / Unmute)',
    titleHideUi: 'Toggle HUD visibility (Shortcut: H)',
    textureObsidianDesc: 'Deep mirror-black stone with gilded squares',
    textureAbbeyDesc: 'Carved monastery limestone aged by centuries',
    textureMossyDesc: 'Ancient ruins with emerald forest moss',
    stoneMaterialHint: 'Physically-based PBR materials: roughness, golden sheen and cathedral reflections are recomputed in real time.',
    keyRotLmb: 'LMB',
    rotDesc: 'Orbit around the board',
    keyPanRmb: 'RMB',
    panDesc: 'Pan the camera',
    keyZoomKeys: '+ / -',
    zoomDesc: 'Smooth zoom',
    keyWasd: 'WASD',
    flyDesc: 'Free flight through the cathedral',
    keyRf: 'R / F',
    liftDesc: 'Ascend / Descend',
    keyH: 'H',
    hideUiDesc: 'Hide the interface',
    volumeLabel: 'Volume',
    evalBarAria: 'Position evaluation',
    copyFen: 'Copy FEN',
    fenCopied: 'FEN copied',
    volumeAriaLabel: 'Set the volume of game sounds',
    renderQualityLabel: 'Render quality',
    qualityLow: 'Low',
    qualityMedium: 'Medium',
    qualityHigh: 'High',
    btnHint: 'Hint',
    keyboardShortcuts: 'Keyboard Shortcuts',
    statsTitle: 'Statistics',
    statsRating: 'Elo rating',
    statsRecord: 'W / L / D',
    statsStreak: 'Streak (+/-)',
    statsBestStreak: 'Best win streak',
    statsReset: 'Reset statistics',
    statsCaption: 'Elo per AI difficulty: starts at 1200, K=32, the opponent plays at its nominal strength (600-2600). Streak shows consecutive wins (+) or losses (-).',
    statsNoGames: 'No games yet',
    puzzleTitle: 'Puzzles',
    puzzleLoad: 'Load puzzle',
    puzzleRestart: 'Restart',
    puzzleProgress: 'Solved',
    puzzleArmed: 'Mate in one: your move!',
    puzzleArmed2: 'Mate in two: your move!',
    puzzleSolved: 'Solved! Checkmate delivered.',
    puzzleTryAgain: 'Not this time: reload the puzzle and try again.',
    moveInputLabel: 'Type a move',
    moveInputPlaceholder: 'e4, Nf3, O-O or e2e4',
    moveInputGo: 'Play',
    moveInputIllegal: 'That move is not legal here.',
    moveInputNotYourTurn: 'It is not your turn.',
    moveInputBusy: 'Wait for the animation to finish.',
    moveInputGameOver: 'The game is over.',
    moveInputNotClaimable: 'This move would not create a claimable draw.',
    scriptMoveN: 'Move {n}',
    scriptMoveCustom: 'Move {n}: custom takeover',
    scriptStepNext: 'Step {i}/{total}, next: {san}',
    scriptStepDone: 'Step {total}/{total} (Done)',
    scriptStatusCustom: 'Custom takeover active at Move {n} (Use [ to step back or ] for AI move).',
    scriptStatusLoaded: 'Loaded {total} half-moves. Step {i}/{total} ready (Use [ and ] to step, Arrow keys to rotate cam).',
    loadCathedralOk: 'Cathedral Architecture Loaded...',
    loadCathedralFail: 'Cathedral failed to load - continuing without it',
    loadPiece: 'Summoning the {name}...',
    pieceNamePawn: 'pawn',
    pieceNameRook: 'rook',
    pieceNameKnight: 'knight',
    pieceNameBishop: 'bishop',
    pieceNameQueen: 'queen',
    pieceNameKing: 'king',
    minShort: 'min'
  },
  ru: {
    brandTitle: 'Wizard Chess',
    loaderTitle: 'Wizard Chess',
    loaderText: 'Призыв архитектуры святилища и каменных фигур…',
    engineErrorTitle: 'Не удалось открыть святилище',
    engineErrorText: 'Трёхмерная сцена перестала работать (нет WebGL или потерян графический контекст). Партия сохраняется автоматически. Перезагрузите страницу, чтобы продолжить.',
    engineErrorReload: 'Перезагрузить',
    turnWhite: 'Ход белых',
    turnBlack: 'Ход чёрных',
    checkSuffix: ' (Шах!)',
    aiSuffix: ' (ИИ)…',
    checkmateWhiteWins: 'Мат — Победа белых',
    checkmateBlackWins: 'Мат — Победа чёрных',
    stalemateDraw: 'Пат — Ничья',
    drawInsufficientMaterial: 'Ничья — недостаточный материал',
    drawFiftyMoveRule: 'Ничья — правило 50 ходов',
    drawThreefoldRepetition: 'Ничья — троекратное повторение',
    drawFivefoldRepetition: 'Ничья — пятикратное повторение',
    drawSeventyFiveMoveRule: 'Ничья — правило 75 ходов',
    btnClaimDraw: 'Заявить ничью',
    btnClaimDrawByIntendedMove: 'Заявить ничью этим ходом',
    playingAsWhite: 'Игра за белых',
    playingAsBlack: 'Игра за чёрных',
    btnPlayAsWhite: 'Играть за белых',
    btnPlayAsBlack: 'Играть за чёрных',
    btnAiMove: 'Ход ИИ',
    btnNewGame: 'Новая игра',
    btnUndo: 'Отменить ход',
    moveHistoryTitle: 'История ходов',
    moveHistoryEmpty: 'Ходы еще не сделаны',
    expandHistory: 'Развернуть',
    collapseHistory: 'Свернуть',
    moveNumber: '№',
    cameraViews: 'Вид камеры',
    cameraViewsSub: 'Повторное нажатие — разворот',
    camPlayer: 'Игрок',
    camTop: 'Сверху',
    camSide: 'Сбоку',
    camWide: 'Собор',
    zoomIn: 'Приблизить (+)',
    zoomOut: 'Отдалить (−)',
    soundDisplay: 'Звук и интерфейс',
    soundOn: 'Звук: Вкл',
    soundMuted: 'Звук: Выкл',
    hideUI: 'Скрыть интерфейс [H]',
    showUI: 'Показать интерфейс',
    controlsMobile: 'Управление',
    closeMobile: 'Закрыть',
    gameActions: 'Действия',
    mobileTouchHint: 'Сенсор: Нажмите на фигуру для хода; 1 палец: вращение; 2 пальца: панорама; Кнопки +/-: зум',
    controlsHint: 'Управление: Клик по фигуре для хода; ЛКМ: вращение; ПКМ: панорама; +/-: зум; WASD + R/F: свободная камера; H: скрыть интерфейс',
    capturedPrefix: 'Взятые фигуры',
    capturedWhite: 'Белые',
    capturedBlack: 'Чёрные',
    checkmateBannerOrnament: 'Суд святилища',
    checkmateTitle: 'Мат',
    checkmateWhiteTriumphs: 'Победа белых. Чёрный король пал.',
    checkmateBlackTriumphs: 'Победа чёрных. Белый король пал.',
    replayKingFall: 'Повторить падение короля',
    dismiss: 'Закрыть',
    langToggleTitle: 'Переключить на английский',

    timeControl: 'Контроль времени',
    bullet: 'Пуля',
    blitz: 'Блиц',
    rapid: 'Рапид',
    classical: 'Классические шахматы',
    untimed: 'Без времени',
    timeOutWhiteWins: 'Время вышло — Победа белых',
    timeOutBlackWins: 'Время вышло — Победа чёрных',
    whiteClockLabel: 'Белые',
    blackClockLabel: 'Чёрные',

    gameVariant: 'Вариант игры',
    variantStandard: 'Классическая расстановка',
    variant960: 'Шахматы Фишера (960)',
    chess960Layout: 'Шахматы-960 №',

    difficulty: 'Сложность ИИ',
    diffNovice: 'Новичок',
    diffBeginner: 'Любитель',
    diffIntermediate: 'Клубный игрок',
    diffAdvanced: 'Мастер',
    diffMaster: 'Гроссмейстер',
    diffLegend: 'Легенда',

    checkThreat: 'Шах королю!',
    boardTextureLabel: 'Камень доски',
    notationStyle: 'Обозначения клеток',
    notationGothic: 'Готические символы',
    notationStandard: 'Стандартные a1–h8',
    textureObsidian: 'Полированный обсидиан',
    textureAbbey: 'Старинное аббатство',
    textureMossy: 'Мшистые руины',

    menuButton: 'Меню',
    menuTitle: 'Меню святилища',
    matchSettings: 'Настройки партии',
    promotionLabel: 'Превращение пешки',
    promotionChoosePrompt: 'Выберите фигуру для превращения пешки',
    promoQueen: 'Ферзь',
    promoRook: 'Ладья',
    promoBishop: 'Слон',
    promoKnight: 'Конь',
    savedGameRestored: 'Партия восстановлена',
    exportPgn: 'Экспорт PGN',
    themeToggleTitle: 'Переключить цветовую тему',
    themeSanctum: 'Тема: Святилище',
    themeDarkGold: 'Тема: Тёмное золото',
    controlsGuideTitle: 'Справка по управлению',

    returnToLiveGame: 'Вернуться к игре',
    previewingMovePrefix: 'Просмотр хода',
    whitePiece: 'Белые',
    blackPiece: 'Чёрные',

    skipTour: 'Пропустить [Esc]',
    cathedralTour: 'Осмотр зала',

    tabGame: 'Партия',
    tabBoard: 'Доска',
    tabCamera: 'Камера',
    tabAudio: 'Звук',
    quickActions: 'Быстрые действия',
    // i18n completeness: formerly hardcoded strings
    clocksAriaLabel: 'Шахматные часы',
    camZoomGroupLabel: 'Масштаб камеры',
    zoomLabel: 'Масштаб:',
    titleSideToggle: 'Сменить сторону: игра белыми или чёрными',
    titleAiMove: 'Пусть ИИ сделает следующий ход',
    titleReset: 'Начать новую партию на алтаре',
    titleCamPlayer: 'Камера игрока (повторный клик перевернёт вид к белым или чёрным)',
    titleCamTop: 'Вид на доску сверху (повторный клик меняет ориентацию к белым или чёрным)',
    titleCamSide: 'Профильный вид сбоку (повторный клик переключает восточный или западный ракурс)',
    titleCamWide: 'Панорама собора (повторный клик переключает северную розу или южный нартекс)',
    titleSoundToggle: 'Переключить объёмный 3D-звук (вкл / выкл)',
    titleHideUi: 'Переключить видимость интерфейса (клавиша H)',
    textureObsidianDesc: 'Глубокий зеркальный камень с золотыми клетками',
    textureAbbeyDesc: 'Резной монастырский известняк с патиной веков',
    textureMossyDesc: 'Древние руины с изумрудным лесным мхом',
    stoneMaterialHint: 'Физические PBR-материалы: шероховатость, металлический блеск золота и отражения собора пересчитываются в реальном времени.',
    keyRotLmb: 'ЛКМ',
    rotDesc: 'Вращение вокруг доски',
    keyPanRmb: 'ПКМ',
    panDesc: 'Панорамирование камеры',
    keyZoomKeys: '+ / −',
    zoomDesc: 'Плавное приближение',
    keyWasd: 'WASD',
    flyDesc: 'Свободный полёт по собору',
    keyRf: 'R / F',
    liftDesc: 'Подъём / Спуск',
    keyH: 'H',
    hideUiDesc: 'Скрыть интерфейс',
    volumeLabel: 'Громкость',
    evalBarAria: 'Оценка позиции',
    copyFen: 'Копировать FEN',
    fenCopied: 'FEN скопирован',
    volumeAriaLabel: 'Настроить громкость звуков игры',
    renderQualityLabel: 'Качество рендера',
    qualityLow: 'Низкое',
    qualityMedium: 'Среднее',
    qualityHigh: 'Высокое',
    btnHint: 'Подсказка',
    keyboardShortcuts: 'Горячие клавиши',
    statsTitle: 'Статистика',
    statsRating: 'Рейтинг Эло',
    statsRecord: 'В / П / Н',
    statsStreak: 'Серия (+/-)',
    statsBestStreak: 'Лучшая серия побед',
    statsReset: 'Сбросить статистику',
    statsCaption: 'Эло на каждую сложность ИИ: старт 1200, K=32, соперник играет в силу своего уровня (600-2600). Серия показывает подряд идущие победы (+) или поражения (-).',
    statsNoGames: 'Партий еще нет',
    puzzleTitle: 'Пазлы',
    puzzleLoad: 'Загрузить пазл',
    puzzleRestart: 'Заново',
    puzzleProgress: 'Решено',
    puzzleArmed: 'Мат в 1 ход — ваш ход!',
    puzzleArmed2: 'Мат в 2 хода — ваш ход!',
    puzzleSolved: 'Решено! Мат поставлен.',
    puzzleTryAgain: 'Не в этот раз: перезагрузи пазл и попробуй снова.',
    moveInputLabel: 'Ввести ход',
    moveInputPlaceholder: 'e4, Nf3, O-O или e2e4',
    moveInputGo: 'Сделать ход',
    moveInputIllegal: 'Такой ход сейчас невозможен.',
    moveInputNotYourTurn: 'Сейчас не ваш ход.',
    moveInputBusy: 'Дождитесь окончания анимации.',
    moveInputGameOver: 'Партия окончена.',
    moveInputNotClaimable: 'Этот ход не создаёт право заявить ничью.',
    scriptMoveN: 'Ход {n}',
    scriptMoveCustom: 'Ход {n}: свой ход',
    scriptStepNext: 'Шаг {i}/{total}, далее: {san}',
    scriptStepDone: 'Шаг {total}/{total} (готово)',
    scriptStatusCustom: 'Вы взяли игру на себя на ходу {n} ([ — шаг назад, ] — ход ИИ).',
    scriptStatusLoaded: 'Загружено полуходов: {total}. Шаг {i}/{total} ([ и ] — шаги, стрелки — камера).',
    loadCathedralOk: 'Собор загружен...',
    loadCathedralFail: 'Собор не загрузился — играем без него',
    loadPiece: 'Призываем фигуру: {name}...',
    pieceNamePawn: 'пешка',
    pieceNameRook: 'ладья',
    pieceNameKnight: 'конь',
    pieceNameBishop: 'слон',
    pieceNameQueen: 'ферзь',
    pieceNameKing: 'король',
    minShort: 'мин'
  }
};

const STORAGE_KEY = 'wizard_chess_lang';

export function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ru' || saved === 'en') return saved;
    const navLang = navigator.language.toLowerCase();
    if (navLang.startsWith('ru')) return 'ru';
  } catch (e) {}
  return 'ru'; // Default to Russian as requested by user in Russian
}

let currentLanguage: Language = getInitialLanguage();
const listeners: Array<(lang: Language) => void> = [];

export function getLanguage(): Language {
  return currentLanguage;
}

export function setLanguage(lang: Language): void {
  currentLanguage = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (e) {}
  for (const fn of listeners) {
    try {
      fn(lang);
    } catch (e) {}
  }
}

export function subscribeLanguage(fn: (lang: Language) => void): () => void {
  listeners.push(fn);
  return () => {
    const idx = listeners.indexOf(fn);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

export function getTranslations(lang: Language = currentLanguage): Translations {
  return translations[lang] || translations.en;
}
