// Grammar charts. `stage` is the stage by which the chart is shown. These
// stage numbers are a best guess, NOT taken from the book: check them against
// the "Language information" sections of the Cambridge Latin Course and edit.
// Each table: rows are labelled by `rows`, columns by `cols`; cells[r][c] is the
// full form. `stem` (optional) is highlighted as the unchanging part.
const GRAMMAR = (() => {
  const CASES = ['nominative', 'accusative', 'genitive', 'dative', 'ablative'];
  const PERS = ['1st sg (I)', '2nd sg (you)', '3rd sg (he/she/it)', '1st pl (we)', '2nd pl (you all)', '3rd pl (they)'];

  const noun = (title, stage, note, forms) => ({
    group: 'Nouns', title, stage, note,
    cols: ['singular', 'plural'], rows: CASES, cells: forms,
  });
  const verb = (title, stage, note, forms, cols) => ({
    group: 'Verbs', title, stage, note, cols, rows: PERS, cells: forms,
  });

  return [
    noun('1st declension: puella (f.) girl', 1, 'Stem puell-', [
      ['puella', 'puellae'], ['puellam', 'puellās'], ['puellae', 'puellārum'], ['puellae', 'puellīs'], ['puellā', 'puellīs']]),
    noun('2nd declension masculine: servus slave', 1, 'Stem serv-', [
      ['servus', 'servī'], ['servum', 'servōs'], ['servī', 'servōrum'], ['servō', 'servīs'], ['servō', 'servīs']]),
    noun('2nd declension neuter: templum temple', 5, 'Neuter: nominative and accusative are always the same; plural -a', [
      ['templum', 'templa'], ['templum', 'templa'], ['templī', 'templōrum'], ['templō', 'templīs'], ['templō', 'templīs']]),
    noun('3rd declension: rēx (m.) king', 3, 'Stem rēg-; nominative changes', [
      ['rēx', 'rēgēs'], ['rēgem', 'rēgēs'], ['rēgis', 'rēgum'], ['rēgī', 'rēgibus'], ['rēge', 'rēgibus']]),
    noun('3rd declension neuter: corpus body', 7, 'Stem corpor-; neuter nominative = accusative, plural -a', [
      ['corpus', 'corpora'], ['corpus', 'corpora'], ['corporis', 'corporum'], ['corporī', 'corporibus'], ['corpore', 'corporibus']]),
    noun('4th declension: manus (f.) hand', 12, 'Stem man-', [
      ['manus', 'manūs'], ['manum', 'manūs'], ['manūs', 'manuum'], ['manuī', 'manibus'], ['manū', 'manibus']]),
    noun('5th declension: rēs (f.) thing', 14, 'Stem r-', [
      ['rēs', 'rēs'], ['rem', 'rēs'], ['reī', 'rērum'], ['reī', 'rēbus'], ['rē', 'rēbus']]),

    {
      group: 'Adjectives', title: 'bonus, bona, bonum (good): singular', stage: 4,
      note: 'Agrees with its noun in gender, number and case',
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES,
      cells: [['bonus', 'bona', 'bonum'], ['bonum', 'bonam', 'bonum'], ['bonī', 'bonae', 'bonī'], ['bonō', 'bonae', 'bonō'], ['bonō', 'bonā', 'bonō']],
    },
    {
      group: 'Adjectives', title: 'bonus, bona, bonum (good): plural', stage: 4,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES,
      cells: [['bonī', 'bonae', 'bona'], ['bonōs', 'bonās', 'bona'], ['bonōrum', 'bonārum', 'bonōrum'], ['bonīs', 'bonīs', 'bonīs'], ['bonīs', 'bonīs', 'bonīs']],
    },

    verb('Present tense', 1, 'Drop -re from the infinitive (1st-3rd) and add the endings; 4th and -iō verbs have a vowel before the ending', [
      ['portō', 'videō', 'regō', 'audiō'],
      ['portās', 'vidēs', 'regis', 'audīs'],
      ['portat', 'videt', 'regit', 'audit'],
      ['portāmus', 'vidēmus', 'regimus', 'audīmus'],
      ['portātis', 'vidētis', 'regitis', 'audītis'],
      ['portant', 'vident', 'regunt', 'audiunt']],
      ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre']),
    verb('Imperfect tense', 4, 'Was / were / used to ...: stem + -ba- + personal ending (-m, -s, -t, -mus, -tis, -nt)', [
      ['portābam', 'vidēbam', 'regēbam', 'audiēbam'],
      ['portābās', 'vidēbās', 'regēbās', 'audiēbās'],
      ['portābat', 'vidēbat', 'regēbat', 'audiēbat'],
      ['portābāmus', 'vidēbāmus', 'regēbāmus', 'audiēbāmus'],
      ['portābātis', 'vidēbātis', 'regēbātis', 'audiēbātis'],
      ['portābant', 'vidēbant', 'regēbant', 'audiēbant']],
      ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre']),
    verb('Perfect tense', 8, 'Perfect stem (3rd principal part) + -ī, -istī, -it, -imus, -istis, -ērunt. Shown with regular 1st-conjugation portāvī, 2nd vīdī, 3rd rēxī, 4th audīvī', [
      ['portāvī', 'vīdī', 'rēxī', 'audīvī'],
      ['portāvistī', 'vīdistī', 'rēxistī', 'audīvistī'],
      ['portāvit', 'vīdit', 'rēxit', 'audīvit'],
      ['portāvimus', 'vīdimus', 'rēximus', 'audīvimus'],
      ['portāvistis', 'vīdistis', 'rēxistis', 'audīvistis'],
      ['portāvērunt', 'vīdērunt', 'rēxērunt', 'audīvērunt']],
      ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre']),
    verb('Pluperfect tense', 11, 'Had ...: perfect stem + -eram, -erās, -erat, -erāmus, -erātis, -erant', [
      ['portāveram', 'vīderam', 'rēxeram', 'audīveram'],
      ['portāverās', 'vīderās', 'rēxerās', 'audīverās'],
      ['portāverat', 'vīderat', 'rēxerat', 'audīverat'],
      ['portāverāmus', 'vīderāmus', 'rēxerāmus', 'audīverāmus'],
      ['portāverātis', 'vīderātis', 'rēxerātis', 'audīverātis'],
      ['portāverant', 'vīderant', 'rēxerant', 'audīverant']],
      ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre']),
    verb('Future tense', 13, 'Will ...: 1st and 2nd conjugation -bō, -bis ...; 3rd and 4th conjugation -am, -ēs ...', [
      ['portābō', 'vidēbō', 'regam', 'audiam'],
      ['portābis', 'vidēbis', 'regēs', 'audiēs'],
      ['portābit', 'vidēbit', 'reget', 'audiet'],
      ['portābimus', 'vidēbimus', 'regēmus', 'audiēmus'],
      ['portābitis', 'vidēbitis', 'regētis', 'audiētis'],
      ['portābunt', 'vidēbunt', 'regent', 'audient']],
      ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre']),
    verb('sum (I am): present, imperfect, perfect, future', 3, 'Irregular: stem es- / er- / fu-', [
      ['sum', 'eram', 'fuī', 'erō'],
      ['es', 'erās', 'fuistī', 'eris'],
      ['est', 'erat', 'fuit', 'erit'],
      ['sumus', 'erāmus', 'fuimus', 'erimus'],
      ['estis', 'erātis', 'fuistis', 'eritis'],
      ['sunt', 'erant', 'fuērunt', 'erunt']],
      ['present', 'imperfect', 'perfect', 'future']),
    {
      group: 'Verbs', title: 'Imperatives and infinitives', stage: 5,
      note: 'Imperative: command (singular / plural). Infinitive: "to ..."',
      cols: ['imperative sg', 'imperative pl', 'infinitive'],
      rows: ['1st: portāre', '2nd: vidēre', '3rd: regere', '4th: audīre'],
      cells: [['portā', 'portāte', 'portāre'], ['vidē', 'vidēte', 'vidēre'], ['rege', 'regite', 'regere'], ['audī', 'audīte', 'audīre']],
    },

    {
      group: 'Pronouns', title: 'ego and tū (I, you)', stage: 6,
      cols: ['ego', 'tū', 'nōs', 'vōs'], rows: CASES,
      cells: [['ego', 'tū', 'nōs', 'vōs'], ['mē', 'tē', 'nōs', 'vōs'], ['meī', 'tuī', 'nostrī', 'vestrī'], ['mihi', 'tibi', 'nōbīs', 'vōbīs'], ['mē', 'tē', 'nōbīs', 'vōbīs']],
    },
    {
      group: 'Pronouns', title: 'hic, haec, hoc (this): singular', stage: 7,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES,
      cells: [['hic', 'haec', 'hoc'], ['hunc', 'hanc', 'hoc'], ['huius', 'huius', 'huius'], ['huic', 'huic', 'huic'], ['hōc', 'hāc', 'hōc']],
    },
    {
      group: 'Pronouns', title: 'hic, haec, hoc (this): plural', stage: 7,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES,
      cells: [['hī', 'hae', 'haec'], ['hōs', 'hās', 'haec'], ['hōrum', 'hārum', 'hōrum'], ['hīs', 'hīs', 'hīs'], ['hīs', 'hīs', 'hīs']],
    },
    {
      group: 'Pronouns', title: 'ille, illa, illud (that): singular', stage: 7,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES,
      cells: [['ille', 'illa', 'illud'], ['illum', 'illam', 'illud'], ['illīus', 'illīus', 'illīus'], ['illī', 'illī', 'illī'], ['illō', 'illā', 'illō']],
    },
    {
      group: 'Pronouns', title: 'ille, illa, illud (that): plural', stage: 7,
      cols: ['masculine', 'feminine', 'neuter'], rows: CASES,
      cells: [['illī', 'illae', 'illa'], ['illōs', 'illās', 'illa'], ['illōrum', 'illārum', 'illōrum'], ['illīs', 'illīs', 'illīs'], ['illīs', 'illīs', 'illīs']],
    },
  ];
})();
