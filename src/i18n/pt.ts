import type { Equipment, MuscleGroup } from '../db/types'

/*
 * Texts of the app in Portuguese. This file is the SOURCE OF TRUTH: the type
 * `Messages` comes from here, and `en.ts` must have exactly the same keys.
 *
 * Text that depends on a value (plural, name, number) is a function.
 */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const muscleGroups: Record<MuscleGroup, string> = {
  chest: 'Peito',
  back: 'Costas',
  traps: 'Trapézio',
  shoulders: 'Ombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebraços',
  quads: 'Quadríceps',
  hamstrings: 'Posteriores',
  adductors: 'Adutores',
  glutes: 'Glúteos',
  calves: 'Panturrilhas',
  core: 'Abdômen',
}

const equipment: Record<Equipment, string> = {
  barbell: 'Barra',
  dumbbell: 'Halteres',
  machine: 'Máquina',
  cable: 'Polia',
  bodyweight: 'Peso corporal',
  kettlebell: 'Kettlebell',
}

export const pt = {
  common: {
    /** Chart periods (PeriodTabs). */
    period: {
      label: 'Período do gráfico',
      short: { '3m': '3M', '1y': '1A', all: 'Tudo' },
      names: { '3m': 'Últimos 3 meses', '1y': 'Último ano', all: 'Tudo' },
      tooFew: 'Poucos registros neste período para um gráfico.',
    },
    close: 'Fechar',
    done: 'Pronto',
    cancel: 'Cancelar',
    save: 'Salvar',
    undo: 'Desfazer',
    // Weight unit (for now only kg; kg/lb comes in when the units.ts functions exist).
    kg: 'kg',
    actionFailed: 'Não foi possível gravar. Tente de novo.',
    back: 'Voltar',
    exerciseFallback: 'Exercício',
    decrease: (label: string) => `Diminuir ${label}`,
    increase: (label: string) => `Aumentar ${label}`,
  },
  app: {
    mainNav: 'Navegação principal',
    openMenu: 'Abrir menu',
    menu: 'Menu',
    /** The floating notices (rest, undo, workout in progress), for screen readers. */
    notices: 'Avisos',
    settings: 'Configurações',
    /** Footer of the site layout (wide windows). */
    footer: 'Seus treinos ficam só neste aparelho.',
  },
  nav: {
    workout: 'Treino',
    routines: 'Rotinas',
    exercises: 'Exercícios',
    history: 'Histórico',
  },
  muscleGroups,
  equipment,
  errors: {
    title: 'Algo deu errado',
    description:
      'O app encontrou um erro inesperado. Seus treinos continuam salvos no aparelho.',
    databaseDescription:
      'Não foi possível abrir os dados deste aparelho. Feche outras abas do Encore e recarregue; se persistir, verifique o espaço livre e se o navegador não está em modo privado.',
    reload: 'Recarregar',
    goToStart: 'Ir para Treino',
  },
  update: {
    available: 'Nova versão disponível',
    later: 'Depois',
    update: 'Atualizar',
  },
  workout: {
    title: 'Treino',
    chooseWorkout: 'Escolha o treino',
    /** Under the workout to do now (or the one in progress). */
    otherWorkouts: 'Outros treinos',
    /** Accessible name of "Iniciar" in the next workout's card. */
    startRoutine: (name: string) => `Iniciar ${name}`,
    /** `date` = "seg., 16 de nov.". */
    lastDone: (date: string) => `última vez ${date}`,
    exerciseCount: (n: number) => plural(n, 'exercício', 'exercícios'),
    nextInSequence: 'próximo da sequência',
    /** With a week plan: the routine planned for today. */
    today: 'treino de hoje',
    /** Today's planned routine, once finished. */
    doneToday: 'feito hoje',
    /** `day` = the next planned weekday, lowercase ("quinta"). */
    /** `day` is the weekday name; mid-sentence it is lower case in Portuguese. */
    upcoming: (day: string) => `próximo: ${day.toLowerCase()}`,
    restDay:
      'Hoje é dia de descanso na sua agenda. As rotinas continuam aqui se quiser treinar.',
    /** The greeting on top of the Workout tab: hello, then what today holds. */
    welcome: {
      /** By `dayPartOf` (greeting.ts). */
      greeting: { morning: 'Bom dia', afternoon: 'Boa tarde', evening: 'Boa noite' },
      today: (name: string) => `Hoje é dia de ${name}.`,
      next: (name: string) => `O próximo é ${name}.`,
      inProgress: (name: string) => `${name} em andamento.`,
      doneToday: 'Treino de hoje feito. Bom descanso.',
    },
    /** `day` = the weekday name, lowercase ("segunda"). */
    missed: (name: string, day: string) =>
      `Você pulou o ${name} de ${day.toLowerCase()}.`,
    catchUp: (name: string) => `Repor ${name}`,
    freeWorkout: 'Treino livre',
    /** Opens the Wellhub app, where the gym check-in is made. */
    wellhubCheckIn: 'Check-in no Wellhub',
    wellhubCheckInHint: 'Abre o app do Wellhub',
    /**
     * The active workout against the last time of the same routine, set by set
     * (`volume` already formatted: "120 kg").
     */
    ghost: {
      ahead: (volume: string) => `${volume} à frente da última vez`,
      behind: (volume: string) => `${volume} atrás da última vez`,
      even: 'Igual à última vez',
      /** Before the first set: only the number to beat is known. */
      toBeat: 'Supere a última vez',
      reference: (date: string, volume: string) => `Última vez (${date}): ${volume}`,
    },
    inProgress: 'Treino em andamento',
    continue: 'Continuar',
    continueTo: (name: string) => `Continuar treino ${name}`,
    backToWorkout: (name: string) => `Voltar ao treino ${name}`,
    /** The Workout tab of an app with no routine yet (first run). */
    noRoutinesTitle: 'Monte seu primeiro treino',
    noRoutinesDescription:
      'Crie uma rotina com os exercícios, as séries e a faixa de repetições de cada um. Ou comece um treino livre e escolha os exercícios na hora.',
    seeRoutines: 'Criar rotina',
    /** `days` = days since the last backup; `null` = never done. */
    backupReminder: (days: number | null) =>
      days === null
        ? 'Você ainda não fez backup. Seus treinos ficam só neste aparelho.'
        : `Último backup há ${days} dias. Seus treinos ficam só neste aparelho.`,
    backupReminderAction: 'Fazer backup',
    weeklyGoal: {
      label: 'Meta da semana',
      thisWeek: 'Esta semana',
      progress: (done: number, goal: number) =>
        `${done} de ${plural(goal, 'treino', 'treinos')}`,
      /** Weeks in a row that met the goal (the current one included once it is met). */
      streak: (n: number) =>
        n === 1 ? '1 semana na meta' : `${n} semanas seguidas na meta`,
      /** The longest streak ever, shown when it is longer than the current one. */
      best: (n: number) => `recorde: ${plural(n, 'semana', 'semanas')}`,
    },
    emptyTitle: 'Treino vazio',
    emptyDescription: 'Adicione o primeiro exercício para começar a registrar as séries.',
    addExercise: '+ Adicionar exercício',
    finish: 'Finalizar treino',
    /** On the timer card, which already says what it is about. */
    finishShort: 'Finalizar',
    progress: (done: number, total: number) =>
      `Progresso do treino: ${done} de ${total} séries`,
    /** Under the workout's name, in the header. */
    setsDone: (done: number, total: number) =>
      `${done} de ${plural(total, 'série', 'séries')}`,
    setDeleted: 'Série excluída',
    exerciseRemoved: 'Exercício removido',
    discarded: 'Treino descartado',
    discard: 'Descartar treino',
    lastTime: (summary: string) => `Última vez: ${summary}`,
    reference: (summary: string) => `Referência: ${summary}`,
    /** The same set last time, under the set's numbers. */
    previousSet: (summary: string) => `Última: ${summary}`,
    /** Accessible-name suffix of a set with a previous counterpart. */
    previousSetLabel: (summary: string) => `última vez ${summary}`,
    /** Drop set: the load lowered right after the set, with no rest. */
    drops: {
      /** Under the set's numbers: "Drop: 45 kg × 8 · 30 kg × 8". */
      line: (list: string) => `Drop: ${list}`,
      /** Accessible-name part of a set with drops. */
      label: (list: string) => `drop ${list}`,
      add: '+ Drop',
      hint: 'Baixe a carga e continue sem descanso.',
      /** Heading of each drop in the set editor. */
      title: (n: number) => `Drop ${n}`,
      remove: (n: number) => `Remover drop ${n}`,
    },
    addSet: '+ Série',
    /** Accessible name of a per-exercise button: the visible text first, then the exercise. */
    forExercise: (action: string, exercise: string) => `${action}: ${exercise}`,
    addEncore: '+ Extra',
    encore: 'Extra',
    addWarmup: '+ Aquecimento',
    warmup: 'Aquecimento',
    /** Exercises of a superset, drawn together in the active workout. */
    superset: {
      label: 'Superset',
      hint: 'Alterne as séries. O descanso vem no fim de cada volta.',
    },
    /** Short label in place of the warm-up set number. */
    warmupShort: 'Aquec.',
    /** "+ Aquecimento": the suggested ramp toward the first working set (`planWarmup`). */
    warmupPlan: {
      working: (load: string) => `Carga de trabalho: ${load}`,
      reasons: {
        compound:
          'Exercício composto: três séries em rampa, cada uma com menos repetições, para chegar aquecido à primeira série sem se cansar.',
        isolation: 'Exercício isolado: duas séries em rampa bastam.',
        muscleWarm: (muscle: string) =>
          `${muscle} já trabalhou hoje: uma série de reconhecimento basta.`,
        bodyweight: 'Sem carga para aumentar: uma série com metade das repetições.',
        light:
          'A carga já é leve: a primeira série serve de aquecimento. Faça as primeiras repetições com calma.',
        noLoad: 'Preencha a carga da primeira série para calcular o aquecimento.',
      },
      /** Share of the working load, in front of each suggested set. */
      percent: (percent: number) => `${percent}%`,
      /** Accessible name of a row: "40% da carga de trabalho: 40 kg × 8". */
      rowLabel: (percent: number, set: string) =>
        `${percent}% da carga de trabalho: ${set}`,
      add: 'Adicionar aquecimento',
    },
    removeExercise: 'Remover exercício',
    /** "Trocar exercício": the machine is taken; replaces the pending sets in place. */
    swap: {
      action: 'Trocar exercício',
      title: (name: string) => `Trocar ${name}`,
    },
    /** Sets logged on the wrong exercise: all of them move, with their loads and reps. */
    correct: {
      action: 'Anotei no exercício errado',
      title: 'Qual foi o exercício certo?',
      done: (name: string) => `Séries movidas para ${name}`,
    },
    moreOptions: (name: string) => `Mais opções: ${name}`,
    /** An exercise's last sessions, opened by tapping its name mid-workout. */
    history: {
      label: 'Últimas sessões',
      empty: 'Primeira vez deste exercício: ainda não há sessões anteriores.',
      progress: 'Ver evolução',
    },
    /** Reps in reserve (RIR): how many more reps were left. 3 means "3 or more". */
    rir: {
      question: 'Quantas reps sobraram?',
      value: (n: number) => (n >= 3 ? 'RIR 3+' : `RIR ${n}`),
    },
    /** Plate calculator under the load in the set editor (barbell). */
    plates: {
      perSide: (plates: string) => `Por lado: ${plates}`,
      barOnly: 'Só a barra',
      belowBar: (bar: string) => `Menos que a barra (${bar} kg)`,
      missing: (kg: string) => `faltam ${kg} kg`,
    },
    /** The day's note of an exercise (shown again the next time). */
    note: {
      add: 'Anotar',
      edit: 'Editar nota',
      title: (name: string) => `Nota · ${name}`,
      label: 'Nota do dia',
      placeholder: 'Ex.: pegada fechada, ombro incomodou',
      hint: 'Aparece na próxima vez que você fizer este exercício. Deixe vazio para apagar.',
      save: 'Salvar nota',
      /** Tapping today's note on the card opens the editor. */
      editLabel: (name: string, note: string) => `Editar nota de ${name}: ${note}`,
      previous: (note: string) => `Nota anterior: ${note}`,
    },
    // `label` is the set number (1, 2...) or "AQ" for warm-up.
    // The name includes exercise and values: there are several "set 1" on screen and the screen reader
    // needs to know which one it is.
    editSet: (label: number | string, details: string) =>
      `Editar série ${label}: ${details}`,
    completeSet: (label: number | string, exercise: string) =>
      `Concluir série ${label} de ${exercise}`,
    undoSet: (label: number | string, exercise: string) =>
      `Desfazer série ${label} de ${exercise}`,
    setTitle: (name: string, n: number) => `${name} · Série ${n}`,
    warmupTitle: (name: string) => `${name} · Aquecimento`,
    weight: 'Carga',
    /** Instead of the load, in an assisted exercise (a pull-up machine). */
    help: 'Ajuda',
    reps: 'Repetições',
    /** Instead of the reps, in a timed exercise (a plank). */
    time: 'Tempo',
    completeSetButton: 'Concluir série',
    deleteSet: 'Excluir série',
    suggestion: {
      label: 'Sugestão',
      increase: 'Subir carga',
      lessHelp: 'Menos ajuda',
      moreHelp: 'Mais ajuda',
      moreReps: (n: number) => (n === 1 ? '+1 rep' : `+${n} reps`),
      /** Last time every top set had reps in reserve: why it jumps more. */
      easy: 'sobrou fôlego',
      moreTime: (seconds: number) => `+${seconds} s`,
      /** Two sessions in a row under the bottom of the range. */
      decrease: 'Reduzir carga',
      /** Right after a deload: back to the load from before it. */
      resume: 'Voltar à carga',
      apply: 'Aplicar',
      applyTo: (name: string) => `Aplicar sugestão em ${name}`,
      applied: 'Aplicada',
    },
    /** Plateau notice: the last 3 sessions did not beat the best before them. */
    plateau: {
      label: 'Platô',
      deload: 'Deload · -10%',
      deloadHint:
        '3 treinos sem superar o seu melhor. Uma sessão 10% mais leve ajuda a voltar mais forte.',
      pushHint:
        '3 treinos sem superar o seu melhor, mas ainda sobravam reps: force mais antes de recuar.',
      dismiss: 'Ignorar',
      dismissFor: (name: string) => `Ignorar platô em ${name}`,
    },
    timer: {
      label: 'Cronômetro',
      start: 'Iniciar cronômetro',
      startShort: 'Iniciar',
      notStarted: 'Não iniciado',
      running: 'Em andamento',
      stopped: 'Parado',
      paused: 'Pausado',
      pause: 'Pausar',
      resume: 'Retomar',
      rest: 'Descansar',
    },
    rest: {
      label: 'Descanso',
      over: 'Descanso acabou',
      go: 'Bora!',
      skip: 'Pular',
      ok: 'OK',
      add15: '+15s',
      /** The next set, under the rest countdown. */
      next: 'Próxima',
      setOf: (n: number, total: number) => `série ${n} de ${total}`,
      plates: (plates: string) => `por lado ${plates}`,
    },
    confirm: {
      finishTitle: 'Finalizar treino?',
      /** `pending` = sets without ✓, which finishing deletes (said out loud, with the count). */
      finishDescription: (n: number, pending: number) =>
        pending === 0
          ? `${plural(n, 'série concluída', 'séries concluídas')}.`
          : `${plural(n, 'série concluída', 'séries concluídas')}. ${
              pending === 1
                ? '1 série não marcada será descartada.'
                : `${pending} séries não marcadas serão descartadas.`
            }`,
      finishEmptyDescription:
        'Nenhuma série foi concluída, então o treino será descartado.',
      finishConfirm: 'Finalizar',
      discardTitle: 'Descartar treino?',
      discardDescription: 'Todas as séries deste treino serão apagadas.',
      discardConfirm: 'Descartar',
      removeTitle: 'Remover exercício?',
      removeDescription: (name: string) => `${name} e as séries dele saem deste treino.`,
      removeConfirm: 'Remover',
    },
  },
  splits: {
    deleted: 'Divisão excluída',
    tabsLabel: 'Divisões de treino',
    newSplit: '+ Nova divisão',
    defaultName: 'Nova divisão',
    createFirst: 'Criar divisão',
    edit: 'Editar divisão',
    editTitle: 'Editar divisão',
    name: 'Nome',
    notes: 'Observações',
    notesPlaceholder: 'Ex.: 4x por semana',
    moveLeft: 'Mover para a esquerda',
    moveRight: 'Mover para a direita',
    routineCount: (n: number) => plural(n, 'rotina', 'rotinas'),
    emptySplit: 'Nenhuma rotina nesta divisão ainda.',
    emptySplitWorkout: 'Esta divisão ainda não tem rotinas.',
    addRoutines: 'Adicionar rotinas',
    deleteSplit: 'Excluir divisão',
    deleteTitle: 'Excluir divisão?',
    /** `n` = how many routines the split has (they are deleted along with it). */
    deleteDescription: (n: number) =>
      n === 0
        ? 'A divisão está vazia e sai da lista.'
        : `A divisão e ${n === 1 ? 'a rotina dela serão excluídas' : `as ${n} rotinas dela serão excluídas`}. Os treinos que você já fez continuam no histórico.`,
    deleteConfirm: 'Excluir',
    /** Title of the selector in the routine editor. */
    ofRoutine: 'Divisão',
    ofRoutineHint: 'Escolha outra divisão para mover esta rotina para lá.',
    /** Week plan of the split: a routine per weekday (the card on the Routines tab). */
    schedule: {
      title: 'Agenda da semana',
      hint: 'Escolha um dia para trocar a rotina.',
      none: 'Escolha um dia e a rotina dele. Sem agenda, a aba Treino segue a sequência.',
      rest: 'Descanso',
      today: 'hoje',
      /** Accessible name of a day row: "Segunda: Upper A". */
      dayLabel: (day: string, routine: string) => `${day}: ${routine}`,
      /** Monday first, like every week in the app. */
      days: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'],
    },
    /** The next planned workout as a Google Calendar event ("Google Agenda" in Brazil). */
    calendar: {
      button: 'Adicionar ao Google Agenda',
      /** Which workout the button sends: "Próximo treino: Quinta, Upper B". */
      next: (day: string, routine: string) => `Próximo treino: ${day}, ${routine}`,
    },
  },
  routines: {
    deleted: 'Rotina excluída',
    title: 'Rotinas',
    count: (n: number) => plural(n, 'treino', 'treinos'),
    emptyTitle: 'Nenhuma rotina ainda',
    emptyDescription:
      'Comece criando uma divisão de treino (por exemplo, Upper/Lower ou PPL) e as rotinas dela.',
    start: 'Iniciar',
    resume: 'Continuar',
    activeTitle: 'Treino em andamento',
    activeDescription: (name: string) =>
      `${name} ainda está em andamento. Finalize ou descarte esse treino antes de começar outro.`,
    goToWorkout: 'Ir para o treino',
    reference: (summary: string) => `Ref.: ${summary}`,
    newRoutine: '+ Nova rotina',
    newTitle: 'Nova rotina',
    namePlaceholder: 'Ex.: Push, Upper A, Peito e tríceps',
    exercisesHint: 'Abra um exercício para ajustar séries, repetições e descanso.',
    unsaved: 'Alterações não salvas',
    noChanges: 'Nenhuma alteração',
    needName: 'Dê um nome à rotina para salvar',
    saveFailed: 'Não foi possível salvar. Tente de novo.',
    discardTitle: 'Descartar alterações?',
    discardDescription: 'As mudanças que você fez nesta rotina ainda não foram salvas.',
    discardConfirm: 'Descartar',
    edit: 'Editar',
    editorTitle: 'Editar rotina',
    notFound: 'Rotina não encontrada',
    name: 'Nome',
    notes: 'Observações',
    notesPlaceholder: 'Ex.: mobilidade antes, cardio no final',
    exercisesTitle: 'Exercícios',
    noExercises: 'Nenhum exercício nesta rotina ainda.',
    addExercise: '+ Adicionar exercício',
    editItem: (name: string) => `Editar ${name}`,
    moveUp: (name: string) => `Mover ${name} para cima`,
    moveDown: (name: string) => `Mover ${name} para baixo`,
    sequence: 'Posição na sequência',
    sequenceHint: 'A ordem define qual rotina o app sugere como a próxima.',
    position: (n: number, total: number) => `${n} de ${total}`,
    moveRoutineUp: 'Subir',
    moveRoutineDown: 'Descer',
    sets: 'Séries',
    repsMin: 'Reps mínimas',
    repsMax: 'Reps máximas',
    timeMin: 'Tempo mínimo',
    timeMax: 'Tempo máximo',
    referenceWeight: 'Carga de referência',
    referenceHelp: 'Ajuda de referência',
    referenceHint:
      'Preenche as séries enquanto ainda não há histórico deste exercício. 0 = sem referência.',
    rest: 'Descanso',
    restDefault: (clock: string) => `Padrão (${clock})`,
    restHint:
      'Depois de cada série deste exercício. "Padrão" segue o descanso das Configurações.',
    warmupSets: 'Séries de aquecimento',
    warmupHint:
      'Geradas ao abrir o treino, em rampa até a carga da primeira série (sem descanso entre elas).',
    /** Superset choice in the routine item sheet; the name is the NEXT exercise. */
    superset: 'Superset',
    supersetAlone: 'Sozinho',
    supersetWith: (name: string) => `Junto com ${name}`,
    supersetHint:
      'Num superset, as séries se alternam entre os exercícios e o descanso só vem no fim de cada volta, com o tempo do último exercício. Mover um exercício desfaz o superset.',
    /** Under an exercise of the next workout's card. */
    supersetNext: (name: string) => `Superset com ${name}`,
    itemNotes: 'Observação',
    itemNotesPlaceholder: 'Ex.: carga por lado',
    removeFromRoutine: 'Remover da rotina',
    deleteRoutine: 'Excluir rotina',
    duplicate: 'Duplicar rotina',
    /** Name of a duplicated routine, to be changed. */
    copyName: (name: string) => `${name} (cópia)`,
    deleteTitle: 'Excluir rotina?',
    deleteDescription:
      'A rotina sai da lista. Os treinos já feitos com ela continuam no histórico.',
    deleteConfirm: 'Excluir',
  },
  exercises: {
    title: 'Exercícios',
    count: (n: number) => `${n} na biblioteca`,
    emptyTitle: 'Nenhum exercício',
    emptyDescription: 'Sua biblioteca de exercícios aparece aqui.',
    search: 'Buscar por nome ou músculo',
    all: 'Todos os grupos',
    kindLabel: 'Tipo de exercício',
    kinds: {
      all: 'Todos',
      free: 'Livres',
      machine: 'Máquinas',
    },
    noResults: 'Nenhum exercício encontrado.',
    alsoCalled: (nickname: string) => `ou “${nickname}”`,
    hiddenByFilters: (n: number) =>
      n === 1
        ? '1 exercício encontrado fora dos filtros escolhidos.'
        : `${n} exercícios encontrados fora dos filtros escolhidos.`,
    clearFilters: 'Buscar em todos',
    /** A goal for the exercise, on its estimated 1RM, with a forecast (exerciseGoal.ts). */
    goal: {
      title: 'Meta de 1RM estimado',
      none: 'Defina aonde quer chegar e veja quanto falta.',
      set: 'Definir meta',
      change: 'Alterar meta',
      remove: 'Remover meta',
      another: 'Nova meta',
      /** "92,5 kg de 100 kg" (both already formatted). */
      progress: (current: string, target: string) => `${current} de ${target}`,
      left: (kg: string) => `Faltam ${kg}`,
      /** Accessible name of the progress bar. */
      bar: (percent: number) => `${percent}% do caminho até a meta`,
      /** `month` = "março de 2027". */
      onPace: (month: string) => `Nesse ritmo: ${month}`,
      flat: 'Sem avanço nas últimas semanas. A previsão volta quando o 1RM subir.',
      far: 'No ritmo atual, longe demais para prever.',
      tooFew: 'A previsão aparece com 4 sessões ao longo de 2 semanas ou mais.',
      reached: (date: string) => `Meta batida em ${date}`,
      editorTitle: 'Meta do exercício',
      field: 'Meta',
      hint: 'Vale pelo 1RM estimado, que sobe com mais carga e com mais repetições.',
      /** Over the chart: "Meta: 100 kg". */
      chart: (value: string) => `Meta: ${value}`,
    },
    detail: {
      alsoWorks: 'Também trabalha',
      records: 'Recordes',
      heaviest: 'Maior carga',
      leastHelp: 'Menor ajuda',
      mostReps: 'Mais repetições',
      helpChart: 'Menor ajuda por sessão',
      /** Library exercises: is the load logged the total, or one side? */
      loadQuestion: 'A carga que você anota é',
      loadQuestionHint:
        'Muda só o volume, também nos treinos antigos. A carga na tela, os recordes e o 1RM ficam como você anotou.',
      /** Exercises that lift part of the body. */
      bodyweightCounts: (percent: string) =>
        `No volume entra ${percent}% do seu peso corporal, mais a carga extra.`,
      assistedCounts: (percent: string) =>
        `No volume entra ${percent}% do seu peso corporal, menos a ajuda.`,
      logBodyWeight: 'Registrar peso corporal',
      logBodyWeightHint:
        'Sem o seu peso corporal, o volume deste exercício fica incompleto.',
      bestOneRepMax: '1RM estimado',
      oneRepMaxChart: '1RM estimado por sessão',
      weightChart: 'Carga máxima por sessão',
      repsChart: 'Máximo de repetições por sessão',
      timeChart: 'Maior tempo por sessão',
      longest: 'Maior tempo',
      /** Screen-reader summary of a chart. */
      chartSummary: (what: string, first: string, last: string, sessions: number) =>
        `${what}: de ${first} a ${last} em ${plural(sessions, 'sessão', 'sessões')}`,
      needMore: 'Treine este exercício mais uma vez para ver o gráfico.',
      sessions: 'Sessões',
      topSet: 'Melhor série',
      oneRepMax: (value: string) => `1RM ${value}`,
      emptyTitle: 'Sem histórico ainda',
      emptyDescription: 'Conclua uma série deste exercício e a evolução aparece aqui.',
      notFoundTitle: 'Exercício não encontrado',
      notFoundDescription: 'Ele pode ter sido excluído.',
    },
    pickTitle: 'Adicionar exercício',
    createNamed: (name: string) => `+ Criar “${name}”`,
    newTitle: 'Novo exercício',
    nameLabel: 'Nome do exercício',
    muscleLabel: 'Músculo principal',
    secondaryLabel: 'Também trabalha (opcional)',
    secondaryHint: 'Cada série conta meia para estes músculos.',
    equipmentLabel: 'Equipamento',
    measureLabel: 'Contado em',
    measures: { reps: 'Repetições', time: 'Tempo (segundos)' },
    loadLabel: 'A carga anotada é',
    loads: {
      total: 'O peso total',
      side: 'De um lado só',
      body: 'Extra, além do corpo',
      help: 'A ajuda da máquina',
    },
    loadHints: {
      total: 'Tudo o que você levanta, contando a barra.',
      side: 'Um halter de dois, ou um lado da máquina: o volume conta em dobro.',
      body: 'Barra fixa, paralela: 0 kg é só o peso do corpo.',
      help: 'Barra fixa assistida, elástico: menos ajuda é progresso.',
    },
    shareLabel: 'Quanto do corpo você levanta',
    shares: { none: 'Não contar', half: 'Metade', most: 'Dois terços', all: 'Inteiro' },
    shareHint: 'Entra no volume, com o peso da tela Peso corporal.',
    /** Editing: the number already logged is kept, only its meaning changes. */
    measureChangeHint:
      'As séries já registradas e a faixa nas rotinas mantêm o número e passam a ser lidas na nova medida.',
    moreOptions: 'Mais opções',
    createAndAdd: 'Criar e adicionar',
    /** Edit and delete a user exercise (its progress screen). */
    manage: {
      edit: 'Editar exercício',
      editTitle: 'Editar exercício',
      nameTaken: 'Já existe um exercício com esse nome.',
      delete: 'Excluir exercício',
      deleteTitle: 'Excluir exercício?',
      deleteDescription:
        'Ele sai da biblioteca e da busca. Os treinos em que você o fez continuam no histórico.',
      deleteConfirm: 'Excluir',
      deleted: 'Exercício excluído',
      inUseTitle: 'Exercício em uso',
      inUseDescription: (routines: string) =>
        `Ele está nas rotinas: ${routines}. Tire o exercício delas antes de excluir.`,
      understood: 'Entendi',
    },
    customHint:
      'O exercício fica salvo na sua biblioteca e passa a aparecer na aba Exercícios.',
  },
  records: {
    /** Short badge on a record set. */
    badge: 'PR',
    personalRecord: 'recorde pessoal',
    newRecord: (exercise: string) => `Novo recorde: ${exercise}`,
    inWorkout: (n: number) => plural(n, 'recorde pessoal', 'recordes pessoais'),
  },
  history: {
    title: 'Histórico',
    count: (n: number) => plural(n, 'treino', 'treinos'),
    emptyTitle: 'Nada por aqui ainda',
    emptyDescription:
      'Cada treino terminado vira um registro nesta tela. O primeiro é o mais difícil.',
    duration: 'Duração',
    sets: 'Séries',
    volume: 'Volume',
    comparedTo: (routine: string, date: string) => `Comparado ao ${routine} de ${date}`,
    minutes: (n: number) => `${n} min`,
    notFoundTitle: 'Treino não encontrado',
    notFoundDescription: 'Ele pode ter sido excluído.',
    deleteWorkout: 'Excluir treino',
    deleteTitle: 'Excluir treino?',
    deleteDescription:
      'Ele sai do histórico e deixa de contar como "última vez" nos próximos treinos.',
    deleteConfirm: 'Excluir',
    workoutDeleted: 'Treino excluído',
    thisWeek: 'Esta semana',
    musclesWorked: 'Músculos trabalhados',
    weeklyLabel: 'Séries da semana por grupo muscular',
    weeklyEmpty: 'Nenhum treino nesta semana ainda.',
    /** `text` = the number as shown ("4,5"). In Portuguese, below 2 is singular ("1,5 série"). */
    setCount: (n: number, text: string) =>
      `${text} ${n > 0 && n < 2 ? 'série' : 'séries'}`,
    halfSets: 'Cada série conta meia para os músculos que só ajudam no exercício.',
    editHint:
      'Abra uma série para corrigir a carga ou as repetições. Se anotou no exercício errado, use "Trocar exercício": as séries ficam como estão.',
    /** Correcting how long a finished workout lasted. */
    fixDuration: 'Corrigir duração',
    saveAsRoutine: 'Salvar como rotina',
    durationTitle: 'Duração do treino',
    durationUnit: 'min',
    durationHint:
      'Para um treino que ficou aberto ou com o cronômetro esquecido. O início não muda.',
    addSetTo: (name: string) => `Adicionar série em ${name}`,
    /** A workout done without the app, logged later. */
    past: {
      open: 'Registrar treino passado',
      title: 'Treino passado',
      day: 'Dia',
      start: 'Início',
      routine: 'Rotina',
      hint: 'Para um treino feito sem o app. Ele entra já terminado, e as séries da rotina vêm com os números da vez anterior, para você corrigir em seguida.',
      future: 'Esse treino terminaria no futuro: ajuste o dia, o início ou a duração.',
      save: 'Registrar',
    },
    loadMore: 'Carregar mais',
    /** Under the list while there are older workouts to load. */
    showing: (shown: number, total: number) => `Mostrando ${shown} de ${total}`,
    /** "Your month / your year" (/historico/resumo). */
    review: {
      title: 'Resumo',
      open: 'Seu mês e seu ano em números',
      scope: 'Período do resumo',
      month: 'Mês',
      year: 'Ano',
      previous: 'Período anterior',
      next: 'Próximo período',
      empty: 'Nenhum treino neste período.',
      workouts: 'Treinos',
      time: 'Tempo',
      hours: (n: number) => `${n} h`,
      perWeek: 'Por semana',
      records: 'Recordes',
      mostImproved: 'Mais evoluiu (1RM estimado)',
      mostDone: 'Mais feito',
      sessions: (n: number) => plural(n, 'treino', 'treinos'),
    },
    /** Sets per muscle over the last 8 weeks (/historico/volume). */
    /** Which muscles are getting stronger, on the 8-week screen (muscleProgress.ts). */
    progress: {
      title: 'Evolução por músculo',
      hint: 'O melhor das últimas 4 semanas contra o das 4 anteriores, exercício por exercício.',
      states: {
        rising: 'Subindo',
        steady: 'Estável',
        falling: 'Caindo',
        noData: 'Sem comparação ainda',
      },
    },
    trend: {
      title: 'Séries por músculo',
      open: 'Ver as últimas 8 semanas',
      hint: (min: number, max: number) =>
        `Séries de trabalho por semana, nas últimas 8 semanas; para os músculos que só ajudam, cada série conta meia. As linhas marcam ${min} e ${max} séries, a faixa usual para hipertrofia.`,
      average: (value: string) => `média ${value}/semana`,
      summary: (muscle: string, weeks: string) =>
        `${muscle}: séries por semana, da mais antiga para esta: ${weeks}`,
      weeksAgo: (n: number) => `há ${n} semanas`,
      thisWeek: 'esta semana',
      /** `date` = its Monday, already formatted. */
      weekOf: (date: string) => `semana de ${date}`,
      emptyTitle: 'Nenhuma série nas últimas 8 semanas',
      emptyDescription: 'Termine um treino e o volume de cada músculo aparece aqui.',
    },
    calendar: {
      label: 'Calendário de treinos',
      previousMonth: 'Mês anterior',
      nextMonth: 'Próximo mês',
      /** How many workouts in the month shown. */
      monthCount: (n: number) => plural(n, 'treino', 'treinos'),
      /** Screen-reader text of a trained day (`date` already formatted). */
      trainedDay: (date: string) => `${date}: treinou`,
      /** A day ahead with a workout in the week plan. */
      plannedDay: (date: string) => `${date}: treino planejado`,
      /** A day ahead with nothing planned: it still opens, to put a workout in the calendar. */
      openDay: (date: string) => `${date}: marcar treino`,
    },
    /** The sheet of a day ahead chosen in the calendar: its workout, to send to Google Calendar. */
    planned: {
      label: 'Treino previsto',
      rest: 'Dia de descanso na sua agenda da semana.',
      noPlan: 'Esta divisão ainda não tem agenda da semana.',
      noRoutines: 'Crie uma rotina para marcar treinos no seu calendário.',
      /** Under "Adicionar ao Google Agenda": what is left to Google's own screen. */
      addHint: 'A hora e a repetição você ajusta no Google',
      /** Heading of the other routines, when the day already has one. */
      other: 'Marcar outro treino',
      /** Heading of the routines, when the day has none. */
      choose: 'Escolha o treino para marcar',
      setUpPlan: 'Montar a agenda da semana',
      toRoutines: 'Ir para Rotinas',
    },
    /** Post-workout summary, right after finishing. */
    finished: {
      title: 'Treino concluído',
      backup: 'Fazer backup',
      /** `percent` = whole-percent volume change against the last time of the routine. */
      volumeChange: (percent: number) =>
        percent === 0
          ? 'Mesmo volume da última vez.'
          : `${percent > 0 ? '+' : '−'}${Math.abs(percent)}% de volume em relação à última vez.`,
      firstTime: 'Primeira vez deste treino: agora você tem uma marca para bater.',
      /** Exercises with a heavier top load, or more reps at it, than last time. */
      progressed: (n: number, total: number) =>
        n === 0
          ? `Nenhum dos ${total} exercícios progrediu desta vez.`
          : `${n} de ${total} ${total === 1 ? 'exercício progrediu' : 'exercícios progrediram'} em relação à última vez.`,
    },
  },
  settings: {
    title: 'Configurações',
    summary: {
      rest: (clock: string) => `Descanso de ${clock}`,
      weightSteps: 'O menor aumento em cada equipamento',
      plates: (bar: string, plates: number) =>
        `Barra de ${bar} · ${plural(plates, 'anilha', 'anilhas')}`,
      goalAuto: 'Automática',
      goal: (n: number) => (n === 1 ? '1 treino por semana' : `${n} treinos por semana`),
    },
    language: 'Idioma',
    rest: 'Descanso',
    restDuration: 'Duração padrão',
    autoStartRest: 'Começar o descanso ao concluir uma série',
    on: 'Ligado',
    off: 'Desligado',
    duringWorkout: 'Durante o treino',
    keepScreenOn: 'Manter a tela ligada',
    wellhubShortcut: 'Check-in do Wellhub na aba Treino',
    restSound: 'Bipe no fim do descanso',
    weightSteps: 'Saltos de carga',
    weightStepsHint:
      'O menor aumento possível em cada equipamento da sua academia. Vale para a sugestão de carga e para os botões − e + da série.',
    plates: {
      title: 'Barra e anilhas',
      hint: 'O editor de série dos exercícios com barra mostra quais anilhas vão em cada lado.',
      bar: 'Peso da barra',
      available: 'Anilhas da sua academia (kg)',
    },
    weeklyGoal: 'Meta semanal',
    weeklyGoalHint:
      'Quantos treinos por semana você quer fazer; o progresso aparece na aba Treino. Auto = uma vez cada rotina da divisão escolhida.',
    weeklyGoalAuto: 'Auto',
    backup: 'Backup',
    backupHint:
      'Seus treinos ficam só neste aparelho. Exporte um arquivo de vez em quando, e importe-o para levar os dados a outro aparelho.',
    exportBackup: 'Exportar backup',
    importBackup: 'Importar backup',
    exported: 'Backup exportado.',
    exportUnconfirmed:
      'Não deu para confirmar que o arquivo foi salvo. Confira seus arquivos ou tente de novo.',
    lastBackup: (days: number | null) =>
      days === null
        ? 'Último backup: nunca'
        : `Último backup: ${days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`}`,
    /** `skipped` = rows the device already had in the same or a newer version. */
    imported: (added: number, updated: number, skipped = 0) =>
      `Backup importado: ${plural(added, 'registro novo', 'registros novos')}, ${plural(updated, 'atualizado', 'atualizados')}.` +
      (skipped > 0
        ? ` ${plural(skipped, 'ignorado', 'ignorados')}: este aparelho já tinha uma versão igual ou mais nova.`
        : ''),
    /** After picking a file: merge it, or make the device equal to it. */
    importTitle: 'Importar backup',
    importFile: (date: string, workouts: number) =>
      `Arquivo de ${date}, com ${plural(workouts, 'treino', 'treinos')}.`,
    importMerge: 'Mesclar',
    importMergeHint:
      'Junta o arquivo com o que está neste aparelho. Em cada registro vale a versão mais recente; nada mais novo é apagado.',
    importReplace: 'Substituir tudo',
    importReplaceHint:
      'Este aparelho fica exatamente como o arquivo. É o que desfaz um erro, como um treino apagado sem querer.',
    replaceTitle: 'Substituir tudo?',
    replaceDescription: (local: number, file: number) =>
      `Este aparelho tem ${plural(local, 'treino', 'treinos')}; o arquivo tem ${file}. Tudo o que foi feito depois desse backup será apagado, e não dá para desfazer. Para guardar o que está aqui, cancele e exporte um backup antes.`,
    replaceConfirm: 'Substituir',
    replaced: (workouts: number) =>
      `Backup restaurado: este aparelho agora tem ${plural(workouts, 'treino', 'treinos')}.`,
    importInvalid: 'Esse arquivo não é um backup do Encore.',
    importFailed: 'Não foi possível importar o backup. Seus dados não foram alterados.',
    exportFailed: 'Não foi possível criar o backup.',
    importNewer:
      'Esse backup veio de uma versão mais nova do app. Atualize o app e tente de novo.',
  },
  bodyWeight: {
    title: 'Peso corporal',
    weight: 'Peso',
    log: 'Registrar peso',
    logged: 'Peso registrado',
    hint: 'Pese-se de manhã, em jejum: assim os números são comparáveis. O que conta é a média da semana, não o número do dia.',
    latest: 'Atual',
    weekAverage: 'Média 7 dias',
    weekChange: 'Na semana',
    chartTitle: 'Evolução',
    /** Screen-reader summary of the chart. */
    chartSummary: (from: string, to: string, n: number) =>
      `Peso corporal: de ${from} a ${to} em ${plural(n, 'registro', 'registros')}`,
    entries: 'Registros',
    empty: 'Nenhum registro ainda.',
    deleted: 'Registro excluído',
    deleteEntry: (date: string) => `Excluir registro de ${date}`,
  },
  about: {
    title: 'Sobre',
    menuItem: 'Sobre o Encore',
    version: (version: string) => `Versão ${version}`,
    tagline: 'Log de treino de musculação que funciona sem internet.',
    offline:
      'Tudo fica salvo no seu aparelho. Sem sinal na academia, o app continua funcionando normalmente.',
    privacy: 'Nenhum dado sai do aparelho: não há conta, servidor nem rastreamento.',
  },
}

export type Messages = typeof pt
