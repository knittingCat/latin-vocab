// Grammar charts, shown cumulatively up to the stage he is on.
//
// Per chart:
//   stage       first stage at which the chart appears
//   rowStage    optional, per row: the stage that row appears at (default: always)
//   colStage    optional, per column
//   fixedCols   optional: columns that are shown as given in quiz mode (never blanked)
//   reference   optional: no quiz button (free-text tables)
//   confirmed   true when the stage comes from the stage-by-stage list the parent supplied;
//               otherwise the stage is a guess and the chart is labelled "stage unconfirmed".
// Rows/cols with no stage in that list (genitive, ablative) are set to 14, the stage he is on now.

// What each stage taught, in the parent's words. Sent to the AI planner as context.
const SYLLABUS = [
  { stage: 1, text: 'nominative' },
  { stage: 2, text: 'accusative' },
  { stage: 3, text: 'declensions 1-3' },
  { stage: 4, text: 'conjugation endings -o, -s, -t' },
  { stage: 5, text: 'plural nominative nouns and verbs' },
  { stage: 6, text: 'past (perfect) and imperfect, singular and plural' },
  { stage: 7, text: 'pronouns (parent note: "no word for pronouns", meaning unclear)' },
  { stage: 8, text: 'superlatives' },
  { stage: 9, text: 'dative' },
  { stage: 10, text: 'plural conjugation, comparatives' },
  { stage: 11, text: 'dative pronouns (me, you, you all, we all), more natural ways of translating the dative, questions with quis, quid, ubi, cur, -ne, num' },
  { stage: 12, text: 'past tense conjugation' },
];

// Charts marked `gender: true` need masculine/feminine/neuter, which his class has not reached.
// They stay in the file but are left out of GRAMMAR; to bring them back once gender is taught,
// change the filter at the bottom of this file.
const GRAMMAR_ALL = (() => {
  const CASES = ['nominative', 'accusative', 'genitive', 'dative', 'ablative'];
  const PERS = ['1st sg (I)', '2nd sg (you)', '3rd sg (he/she/it)', '1st pl (we)', '2nd pl (you all)', '3rd pl (they)'];
  const CONJ = ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre'];
  // nominative/accusative stages vary by chart; genitive and ablative were not in the list (14); dative is stage 9.
  const caseStages = (nom, acc) => [nom, acc, 14, 9, 14];

  const noun = (title, stage, note, cells, nom, acc, confirmed = true) => ({
    group: 'Nouns', title, stage, confirmed, note,
    cols: ['singular', 'plural'], colStage: [1, 5], rows: CASES, rowStage: caseStages(nom, acc), cells,
  });
  const verb = (title, stage, note, cells, cols, rowStage, confirmed = true) => ({
    group: 'Verbs', title, stage, confirmed, note, cols, rows: PERS, rowStage, cells,
  });

  return [
    noun('1st declension: puella girl', 1, 'Stem puell-', [
      ['puella', 'puellae'], ['puellam', 'puellās'], ['puellae', 'puellārum'], ['puellae', 'puellīs'], ['puellā', 'puellīs']], 1, 2),
    noun('2nd declension: servus slave', 1, 'Stem serv-', [
      ['servus', 'servī'], ['servum', 'servōs'], ['servī', 'servōrum'], ['servō', 'servīs'], ['servō', 'servīs']], 1, 2),
    { ...noun('2nd declension neuter: templum temple', 3, 'Neuter: nominative and accusative are always the same; plural -a', [
      ['templum', 'templa'], ['templum', 'templa'], ['templī', 'templōrum'], ['templō', 'templīs'], ['templō', 'templīs']], 3, 3), gender: true },
    noun('3rd declension: rēx king', 3, 'Stem rēg-; the nominative changes', [
      ['rēx', 'rēgēs'], ['rēgem', 'rēgēs'], ['rēgis', 'rēgum'], ['rēgī', 'rēgibus'], ['rēge', 'rēgibus']], 3, 3),
    { ...noun('3rd declension neuter: corpus body', 3, 'Stem corpor-; neuter nominative = accusative, plural -a', [
      ['corpus', 'corpora'], ['corpus', 'corpora'], ['corporis', 'corporum'], ['corporī', 'corporibus'], ['corpore', 'corporibus']], 3, 3), gender: true },
    {
      ...noun('4th declension: manus hand', 14, 'Stem man-', [
        ['manus', 'manūs'], ['manum', 'manūs'], ['manūs', 'manuum'], ['manuī', 'manibus'], ['manū', 'manibus']], 14, 14, false),
      colStage: [14, 14],
    },
    {
      ...noun('5th declension: rēs thing', 14, 'Stem r-', [
        ['rēs', 'rēs'], ['rem', 'rēs'], ['reī', 'rērum'], ['reī', 'rēbus'], ['rē', 'rēbus']], 14, 14, false),
      colStage: [14, 14],
    },

    {
      group: 'Adjectives', title: 'bonus, bona, bonum (good): singular', stage: 4, confirmed: false, gender: true,
      note: 'Agrees with its noun in gender, number and case',
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES, rowStage: [4, 4, 14, 9, 14],
      cells: [['bonus', 'bona', 'bonum'], ['bonum', 'bonam', 'bonum'], ['bonī', 'bonae', 'bonī'], ['bonō', 'bonae', 'bonō'], ['bonō', 'bonā', 'bonō']],
    },
    {
      group: 'Adjectives', title: 'bonus, bona, bonum (good): plural', stage: 5, confirmed: false, gender: true,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES, rowStage: [5, 5, 14, 9, 14],
      cells: [['bonī', 'bonae', 'bona'], ['bonōs', 'bonās', 'bona'], ['bonōrum', 'bonārum', 'bonōrum'], ['bonīs', 'bonīs', 'bonīs'], ['bonīs', 'bonīs', 'bonīs']],
    },
    {
      group: 'Adjectives', title: 'Superlatives (most ...)', stage: 8, confirmed: true,
      note: 'Regular: stem + -issimus. -er adjectives add -rimus; some -lis adjectives add -limus. A few are irregular.',
      cols: ['positive', 'superlative'], fixedCols: [0],
      rows: ['high', 'long', 'brave, strong', 'beautiful', 'easy', 'good', 'bad', 'big', 'small'],
      cells: [['altus', 'altissimus'], ['longus', 'longissimus'], ['fortis', 'fortissimus'], ['pulcher', 'pulcherrimus'],
        ['facilis', 'facillimus'], ['bonus', 'optimus'], ['malus', 'pessimus'], ['magnus', 'maximus'], ['parvus', 'minimus']],
    },
    {
      group: 'Adjectives', title: 'Comparatives (more ...)', stage: 10, confirmed: true,
      note: 'Regular: stem + -ior. A few are irregular.',
      cols: ['positive', 'comparative'], fixedCols: [0],
      rows: ['high', 'long', 'brave, strong', 'beautiful', 'easy', 'good', 'bad', 'big', 'small'],
      cells: [['altus', 'altior'], ['longus', 'longior'], ['fortis', 'fortior'], ['pulcher', 'pulchrior'],
        ['facilis', 'facilior'], ['bonus', 'melior'], ['malus', 'peior'], ['magnus', 'maior'], ['parvus', 'minor']],
    },
    {
      group: 'Adjectives', title: 'altior (higher): how a comparative declines', stage: 10, confirmed: true,
      note: 'Declines like a 3rd declension noun, with -ior- before the endings',
      cols: ['singular', 'plural'], rows: CASES, rowStage: [10, 10, 14, 10, 14],
      cells: [['altior', 'altiōrēs'], ['altiōrem', 'altiōrēs'], ['altiōris', 'altiōrum'], ['altiōrī', 'altiōribus'], ['altiōre', 'altiōribus']],
    },

    verb('Present tense', 4, 'Drop -re from the infinitive (1st-3rd) and add the endings; 4th and -iō verbs have a vowel before the ending', [
      ['portō', 'videō', 'regō', 'audiō'],
      ['portās', 'vidēs', 'regis', 'audīs'],
      ['portat', 'videt', 'regit', 'audit'],
      ['portāmus', 'vidēmus', 'regimus', 'audīmus'],
      ['portātis', 'vidētis', 'regitis', 'audītis'],
      ['portant', 'vident', 'regunt', 'audiunt']],
      CONJ, [4, 4, 4, 10, 10, 5]),
    verb('Imperfect tense', 6, 'Was / were / used to ...: stem + -ba- + personal ending (-m, -s, -t, -mus, -tis, -nt)', [
      ['portābam', 'vidēbam', 'regēbam', 'audiēbam'],
      ['portābās', 'vidēbās', 'regēbās', 'audiēbās'],
      ['portābat', 'vidēbat', 'regēbat', 'audiēbat'],
      ['portābāmus', 'vidēbāmus', 'regēbāmus', 'audiēbāmus'],
      ['portābātis', 'vidēbātis', 'regēbātis', 'audiēbātis'],
      ['portābant', 'vidēbant', 'regēbant', 'audiēbant']],
      CONJ, [12, 12, 6, 12, 12, 6]),
    verb('Perfect tense', 6, 'Perfect stem (3rd principal part) + -ī, -istī, -it, -imus, -istis, -ērunt. Shown with regular 1st-conjugation portāvī, 2nd vīdī, 3rd rēxī, 4th audīvī', [
      ['portāvī', 'vīdī', 'rēxī', 'audīvī'],
      ['portāvistī', 'vīdistī', 'rēxistī', 'audīvistī'],
      ['portāvit', 'vīdit', 'rēxit', 'audīvit'],
      ['portāvimus', 'vīdimus', 'rēximus', 'audīvimus'],
      ['portāvistis', 'vīdistis', 'rēxistis', 'audīvistis'],
      ['portāvērunt', 'vīdērunt', 'rēxērunt', 'audīvērunt']],
      CONJ, [12, 12, 6, 12, 12, 6]),
    verb('Pluperfect tense', 14, 'Had ...: perfect stem + -eram, -erās, -erat, -erāmus, -erātis, -erant', [
      ['portāveram', 'vīderam', 'rēxeram', 'audīveram'],
      ['portāverās', 'vīderās', 'rēxerās', 'audīverās'],
      ['portāverat', 'vīderat', 'rēxerat', 'audīverat'],
      ['portāverāmus', 'vīderāmus', 'rēxerāmus', 'audīverāmus'],
      ['portāverātis', 'vīderātis', 'rēxerātis', 'audīverātis'],
      ['portāverant', 'vīderant', 'rēxerant', 'audīverant']],
      CONJ, [14, 14, 14, 14, 14, 14], false),
    verb('Future tense', 13, 'Will ...: 1st and 2nd conjugation -bō, -bis ...; 3rd and 4th conjugation -am, -ēs ...', [
      ['portābō', 'vidēbō', 'regam', 'audiam'],
      ['portābis', 'vidēbis', 'regēs', 'audiēs'],
      ['portābit', 'vidēbit', 'reget', 'audiet'],
      ['portābimus', 'vidēbimus', 'regēmus', 'audiēmus'],
      ['portābitis', 'vidēbitis', 'regētis', 'audiētis'],
      ['portābunt', 'vidēbunt', 'regent', 'audient']],
      CONJ, [13, 13, 13, 13, 13, 13], false),
    verb('sum (I am): present, imperfect, perfect, future', 3, 'Irregular: stem es- / er- / fu-', [
      ['sum', 'eram', 'fuī', 'erō'],
      ['es', 'erās', 'fuistī', 'eris'],
      ['est', 'erat', 'fuit', 'erit'],
      ['sumus', 'erāmus', 'fuimus', 'erimus'],
      ['estis', 'erātis', 'fuistis', 'eritis'],
      ['sunt', 'erant', 'fuērunt', 'erunt']],
      ['present', 'imperfect', 'perfect', 'future'], [3, 3, 3, 3, 3, 3], false),
    {
      group: 'Verbs', title: 'Imperatives and infinitives', stage: 5, confirmed: false,
      note: 'Imperative: command (singular / plural). Infinitive: "to ..."',
      cols: ['imperative sg', 'imperative pl', 'infinitive'],
      rows: ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre'],
      cells: [['portā', 'portāte', 'portāre'], ['vidē', 'vidēte', 'vidēre'], ['rege', 'regite', 'regere'], ['audī', 'audīte', 'audīre']],
    },

    {
      group: 'Pronouns', title: 'ego and tū (I, you)', stage: 7, confirmed: false,
      note: 'The dative (mihi, tibi, nōbīs, vōbīs) is the stage 11 set: me, you, we, you all',
      cols: ['ego', 'tū', 'nōs', 'vōs'], rows: CASES, rowStage: [7, 7, 14, 11, 7],
      cells: [['ego', 'tū', 'nōs', 'vōs'], ['mē', 'tē', 'nōs', 'vōs'], ['meī', 'tuī', 'nostrī', 'vestrī'], ['mihi', 'tibi', 'nōbīs', 'vōbīs'], ['mē', 'tē', 'nōbīs', 'vōbīs']],
    },
    {
      group: 'Pronouns', title: 'hic, haec, hoc (this): singular', stage: 7, confirmed: false, gender: true,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES, rowStage: [7, 7, 14, 14, 14],
      cells: [['hic', 'haec', 'hoc'], ['hunc', 'hanc', 'hoc'], ['huius', 'huius', 'huius'], ['huic', 'huic', 'huic'], ['hōc', 'hāc', 'hōc']],
    },
    {
      group: 'Pronouns', title: 'hic, haec, hoc (this): plural', stage: 7, confirmed: false, gender: true,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES, rowStage: [7, 7, 14, 14, 14],
      cells: [['hī', 'hae', 'haec'], ['hōs', 'hās', 'haec'], ['hōrum', 'hārum', 'hōrum'], ['hīs', 'hīs', 'hīs'], ['hīs', 'hīs', 'hīs']],
    },
    {
      group: 'Pronouns', title: 'ille, illa, illud (that): singular', stage: 7, confirmed: false, gender: true,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES, rowStage: [7, 7, 14, 14, 14],
      cells: [['ille', 'illa', 'illud'], ['illum', 'illam', 'illud'], ['illīus', 'illīus', 'illīus'], ['illī', 'illī', 'illī'], ['illō', 'illā', 'illō']],
    },
    {
      group: 'Pronouns', title: 'ille, illa, illud (that): plural', stage: 7, confirmed: false, gender: true,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES, rowStage: [7, 7, 14, 14, 14],
      cells: [['illī', 'illae', 'illa'], ['illōs', 'illās', 'illa'], ['illōrum', 'illārum', 'illōrum'], ['illīs', 'illīs', 'illīs'], ['illīs', 'illīs', 'illīs']],
    },

    {
      group: 'Questions', title: 'Asking questions', stage: 11, confirmed: true, reference: true,
      note: 'quis (who) and quid (what) are question pronouns; ubi, cur are question adverbs; -ne and num turn a statement into a yes/no question',
      cols: ['meaning / how it works'], rows: ['quis?', 'quid?', 'ubi?', 'cur?', '-ne (added to the first word)', 'num ...?'],
      cells: [['who?'], ['what?'], ['where?'], ['why?'], ['a plain yes/no question: Estne puella hīc? = Is the girl here?'], ['a yes/no question that expects the answer "no"']],
    },
  ];
})();
const GRAMMAR = GRAMMAR_ALL.filter((t) => !t.gender);
