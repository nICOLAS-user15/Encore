import type { ID } from '../../db/types'

/*
 * Other names people use for the library exercises, by id, for the search only ("voador"
 * finds the fly machine). They live in the code and not in the database: no migration, and a
 * new one reaches every device with the next version. Portuguese and English together, like
 * the search itself. Only what the two names of the exercise do not already say.
 *
 * The same nickname may belong to several exercises ("avanço"): the search shows them all.
 */

// One exercise per line, like the tables in src/db.
// prettier-ignore
export const NICKNAMES: Readonly<Record<ID, readonly string[]>> = {
  'd583a392-b227-4970-a6ff-07c929916fd3': ['supino livre', 'barbell bench press', 'chest press'], // Bench Press
  'a622af38-a710-488e-b39e-8c595b5b3a3e': ['supino 45'], // Incline Dumbbell Bench Press
  'eccbc03e-9ee3-40f0-a9ae-545585464188': ['voador', 'pec deck', 'butterfly', 'chest fly'], // Fly Machine
  '3476e4b6-7431-46ce-b50e-c654cd9fe413': ['apoio de frente', 'flexão de solo', 'press-up'], // Push-up
  '25040dfc-6e71-42e6-bf59-60592896dfa8': ['terra', 'deadlift convencional'], // Deadlift
  '5288f16c-a4e3-4624-92c7-af4a86a9106e': ['remada livre', 'bent-over row'], // Barbell Row
  '5cddea39-1d2a-4db6-8948-c7cbb9ce5b0f': ['pulley frente', 'puxada alta', 'puxada aberta', 'puxador'], // Lat Pulldown
  '5767b536-3667-4f49-87b6-c6e82876c3e8': ['barra pronada', 'barra livre'], // Pull-up
  '70ccae95-b924-473c-ba5d-f065a95bb0e6': ['remada sentada', 'remada no triângulo', 'remada na polia baixa', 'low row'], // Seated Cable Row
  'b238da7f-84bd-4597-8ae5-ef944327ade3': ['desenvolvimento com barra', 'military press', 'shoulder press', 'OHP'], // Overhead Press
  '0a83f5f4-4394-41e2-9b53-70808a35693e': ['elevação lateral com halteres', 'side raise'], // Lateral Raises (dumbbells)
  'b49b53af-e001-4e85-a981-78184eb3ff35': ['rosca com barra reta', 'biceps curl'], // Barbell Curl
  '582071f6-194d-48c9-b94e-444f69374975': ['tríceps pulley', 'tríceps barra', 'triceps press-down'], // Cable Triceps Pushdown
  '77b45908-566a-4f7f-b5ad-3fffc14d9856': ['testa com barra W', 'lying triceps extension'], // Skull Crusher
  '521f85a1-bb9e-4e65-a62a-af68f1df421f': ['paralelas', 'fundos'], // Dips
  'd83ca170-a96a-4895-b7ee-9f9957f035d2': ['agachamento com barra', 'back squat', 'barbell squat'], // Squats
  '0f4b184d-9b1c-4a8a-8d0a-11bf5c0ac5b4': ['prensa de pernas'], // Leg Press 45°
  'e335814f-b2d5-4028-9af2-259a116840f9': ['extensora', 'mesa extensora'], // Leg Extensions
  '9da25964-9985-4b1b-8a84-855fd55f1a08': ['levantamento terra com pernas estendidas'], // Stiff-Leg Deadlift
  '1b6f3b32-0bce-4d37-86ec-8fef101845c7': ['flexora deitado', 'lying leg curl'], // Leg Curl Machine
  '2edf3dbe-5a3c-40bb-9a80-5cf171da8c48': ['elevação de quadril', 'ponte com barra'], // Hip Thrust
  '76852518-5cd5-4585-9079-8e06cdc47e3c': ['gêmeos em pé', 'gastrocnêmio'], // Calf Raises (standing)
  'ef4343bb-ffb2-4c16-b267-126b9534442e': ['abdominal reto', 'abdominal curto', 'abdominal no chão'], // Crunch
  'a5a0e43c-ee0c-46c2-a5bd-1e83d66eeb3c': ['supino sentado', 'supino vertical', 'máquina de supino'], // Chest Press Machine
  '9c407137-217d-4869-8483-d748be7d461f': ['crucifixo reto', 'chest fly'], // Dumbbell Fly
  'dafbc67e-f391-4c59-8387-51aa987c4c9f': ['cross over', 'crucifixo na polia', 'cable fly'], // Cable Crossover
  'f575fda0-9472-4d39-a0d3-6f02c89b10a6': ['crossover na polia baixa'], // Low-to-High Cable Fly
  '89f26fde-6ce5-40e7-96bc-d4e6afcf8efc': ['puxada fechada', 'pulley triângulo', 'close-grip pulldown'], // Triangle Lat Pulldown
  '12002bef-7553-4dba-a624-994b0a22786d': ['pullover na polia', 'pullover na corda', 'cable pullover'], // Straight-Arm Pulldown
  'd77ae54e-616d-49b9-84d6-94c396d6262b': ['remada T'], // T-Bar Row
  '27308cd4-6cf1-4e9d-affe-21c95e42641a': ['serrote', 'single-arm row'], // One-Arm Dumbbell Row
  'f766f061-4a7c-4ee9-be29-142a3c28c793': ['remada sentada na máquina'], // Machine Row
  'c90b3ea9-95d1-4c63-88e6-2e62c4fb1940': ['banco romano', 'extensão lombar', 'hyperextension'], // Back Extensions
  '725dd439-48ff-4494-8fd3-70b2e78c5af2': ['encolhimento de ombros'], // Dumbbell Shrug
  'c103b208-23b6-43d1-93aa-e70e9787d1cd': ['abdução de ombro'], // Lateral Raise Machine
  '8165e0f5-dfeb-43b6-b647-65f4c587762b': ['elevação frontal com halteres'], // Front Raises
  'b0f757ba-6181-4365-ac2d-6fd0d817a662': ['voador invertido', 'voador inverso', 'posterior de ombro', 'deltoide posterior', 'rear delt'], // Reverse Fly Machine
  '1feed88c-1376-4147-9889-124e9477346a': ['posterior de ombro', 'deltoide posterior', 'rear delt'], // Reverse Dumbbell Fly
  '2a7daf92-b906-46fc-994f-bfab5ac6e8cd': ['puxada para o rosto', 'posterior de ombro'], // Face Pull
  'ff9eafae-33c9-41d2-ab2a-59b4cc3240f5': ['rosca inclinada', 'incline curl'], // Curls 45°
  '52277721-e870-46ee-a609-9dc58f837228': ['rosca direta na W'], // EZ-Bar Curl
  '270e767f-2ba1-4c5c-bd91-114dac5ef29c': ['banco Scott', 'preacher curl'], // Scott Curl Machine
  'a1ed8737-0de8-4a00-ba7e-a55d20b5257b': ['rosca direta na polia', 'rosca no pulley'], // Cable Curl
  '7e4c27c6-a239-492b-ae6e-4a288e208d43': ['overhead rope extension', 'tríceps acima da cabeça'], // French Triceps (rope)
  '2ebd4a81-0a89-4a2b-b585-99ebcc9881e5': ['tríceps acima da cabeça'], // Overhead Dumbbell Extension
  'cab21a0e-1632-4cf3-b801-a15227f3ac33': ['supino pegada fechada'], // Close-Grip Bench Press
  'fa81a354-7c41-4b4a-853d-9579b8709148': ['tríceps banco'], // Bench Dips
  '02d86c23-9f8e-40e2-901b-78991af0f2a6': ['hack machine', 'agachamento hack'], // Pendulum / Hack Squat
  '98c249d7-bd7a-4fba-bf54-672854eb0003': ['agachamento na barra guiada'], // Smith Machine Squat
  'e2693e30-d085-4e83-b108-248ea6b4bbe7': ['afundo búlgaro'], // Bulgarian Split Squat
  'e03ea205-bedb-4b85-8659-19f81c528fd6': ['avanço', 'passada'], // Dumbbell Lunges
  'eb658e68-5211-4b37-9ca9-375fb1e04c45': ['agachamento com kettlebell', 'agachamento cálice'], // Goblet Squat
  'd23b61e8-70b3-44c7-a268-e471a0950897': ['adutora', 'máquina de fechar as pernas', 'inner thigh'], // Hip Adduction Machine
  'e1d4fcd9-221f-4408-8ad5-af331b6f5ce0': ['abdutora', 'máquina de abrir as pernas', 'glúteo médio', 'outer thigh'], // Hip Abduction Machine
  'c908bf0c-8e2e-49f1-a9db-3601e9407f81': ['RDL'], // Romanian Deadlift
  'e2d12654-e5db-4aea-b3d1-d005e806d4b4': ['flexora sentado'], // Seated Leg Curl
  '73aec486-d10b-489b-9499-dfb3acfbd82a': ['elevação de quadril no chão'], // Glute Bridge
  'b250954f-c344-460b-8310-15fce5880f23': ['terra sumô'], // Sumo Deadlift
  '497b0419-7734-497e-a5ee-ea80a66063f3': ['gêmeos sentado', 'banco sóleo', 'soleus'], // Calf Raises (seated)
  'd6f87811-869d-4d76-8762-fd0556ee5bc6': ['abdominal na barra', 'abdominal infra'], // Hanging Leg Raise
  '535b9c3b-9d2d-4f22-8e3c-824535634026': ['elevação de pernas deitado'], // Lying Leg Raise
  'b5f7016e-4be7-4632-b312-f5de2fb017fd': ['prancha abdominal', 'prancha frontal'], // Plank
  '9df71f4e-6b3c-4533-aa56-52572e50c742': ['rolinho', 'rodinha'], // Ab Wheel Rollout
  '98165759-8661-4be9-b306-730762adbce6': ['antirrotação'], // Pallof Press
  '1000d692-94d1-442d-82e0-866635900983': ['flexão de punho'], // Barbell Wrist Curl
  '3300825f-f810-4f51-b6d4-d5279ae420b6': ['extensão de punho'], // Reverse Barbell Wrist Curl
  '2d738ada-8e36-4e90-a2ef-b13746132ef6': ['hammer strength', 'supino hammer', 'supino convergente'], // Plate-Loaded Chest Press
  '3da5be21-f826-4363-944a-cee6045297af': ['hammer strength', 'supino inclinado hammer'], // Plate-Loaded Incline Press
  'f075584e-60df-4d35-87c1-b1bde2a120d0': ['mergulho', 'fundos', 'dip'], // Chest Dips
  '04d804d8-5eaf-4c40-9f9b-9a35760109fb': ['gravitron', 'assisted chin-up machine'], // Assisted Pull-up
  '67c42438-e151-4c4a-9543-e178bb1c436c': ['barra fixa triângulo', 'hammer grip'], // Neutral-Grip Pull-up
  '13601e67-9128-4c25-9d00-0bcc89cfd0ad': ['hammer strength', 'remada hammer', 'iso row'], // Plate-Loaded Row
  '686827b4-9836-4f11-9d1b-c05a6b633abd': ['hammer strength', 'puxada hammer', 'iso pulldown'], // Plate-Loaded Pulldown
  '702e2e80-349f-4903-a5b5-3a864416c34e': ['remada yates', 'yates row'], // Underhand Barbell Row
  'd96fb762-ea75-48ec-bee6-b5af3b2aeada': ['remada peito apoiado', 'remada seal', 'incline row'], // Chest-Supported Dumbbell Row
  '5f59df28-09cf-4833-995c-4b280ab06df1': ['australian pull-up', 'barra australiana'], // Inverted Row
  '013e8a2b-6859-45ca-93d2-ef9a5bb9ad5b': ['extensão lombar na máquina', 'lower back machine'], // Back Extension Machine
  'aded6d91-12d3-45a7-8fa8-366087868f37': ['nautilus'], // Pullover Machine
  '14407730-a2c6-4382-a10a-3c9dd034c8c7': ['hammer strength', 'desenvolvimento hammer'], // Plate-Loaded Shoulder Press
  'b0966f88-d8ae-4451-ab8a-7fa92121d73a': ['posterior de ombro', 'deltoide posterior', 'rear delt'], // Cable Reverse Fly
  'c0bf36b9-c91a-4ed0-9a40-83b2357de0f0': ['manguito rotador', 'rotator cuff'], // Cable External Rotation
  'fb371e5c-7faa-46ac-b696-5280fbcce61c': ['rosca direta com halteres'], // Dumbbell Curl
  '9764aeeb-3887-4830-ba18-053460d60bd5': ['rosca aranha'], // Spider Curl
  'ccf03043-a375-484f-b9f7-d40864b8716a': ['behind-the-back curl'], // Bayesian Curl
  'fbb831df-8bbd-4205-99b0-2ff7e12566f4': ['rosca duplo bíceps', 'overhead curl'], // High Cable Curl
  '120c2a4b-a080-4514-8cda-d5a43793d668': ['tríceps supinado'], // Reverse-Grip Pushdown
  '6010efe7-1347-41bb-873a-d46c4c9cc428': ['gravitron', 'mergulho assistido'], // Assisted Dips
  '9722d154-b869-4f78-8c2d-201d052eefeb': ['flexão fechada', 'close-grip push-up'], // Diamond Push-up
  '03743ea3-0f12-4647-b1b1-1e279fa9f93a': ['farmer carry', 'farmers walk'], // Farmer's Walk
  '103f0808-0a17-4d88-8751-0b36ea042764': ['pendurar na barra', 'pegada'], // Dead Hang
  'f64fc55b-af41-45b1-b90e-f4a5100e948f': ['hex bar'], // Trap Bar Deadlift
  'd843df42-657f-4d17-bce0-b9a06a972459': ['avanço'], // Barbell Lunges
  '7ae1cf87-2088-423b-bc7d-5b16fe7d560e': ['avanço', 'afundo caminhando'], // Walking Lunges
  '77969936-f7a1-4865-821f-95d54858ce13': ['avanço'], // Smith Machine Split Squat
  '31239139-7847-45a7-951d-053ec52a402a': ['subida no caixote'], // Dumbbell Step-up
  '519c8e6a-3dfd-4820-aaec-f8a4ac748e9f': ['agachamento sem peso', 'air squat'], // Bodyweight Squat
  '00b38c3a-4792-460b-9543-1688e288b42a': ['agachamento isométrico', 'isometria na parede'], // Wall Sit
  'fd132c0a-28a0-4eb2-917e-7e3cfdccdce7': ['plié'], // Dumbbell Sumo Squat
  '70e32273-eefd-4ff6-9364-c86b6dc038d4': ['stiff unilateral', 'single-leg RDL'], // Single-Leg Romanian Deadlift
  '8da3c9c6-e7b7-4e6f-92a9-f222e3290d68': ['bola suíça', 'stability ball'], // Swiss Ball Leg Curl
  '3a6ec9c7-d6c5-45c5-9efa-84070cbc1dfa': ['stiff no smith', 'smith RDL'], // Smith Machine Romanian Deadlift
  'b4177d0f-7da7-4aeb-aaf6-2ac1e2ff98e9': ['adutora na polia'], // Cable Hip Adduction
  '5d0f7882-e66f-46fc-a378-5b247aa1ce4b': ['adutora na prancha'], // Copenhagen Plank
  'dd59117e-2634-4018-9b78-283219d08ed6': ['agachamento cossaco', 'cossack squat', 'avanço lateral'], // Lateral Lunge
  '743f964e-3a3c-4935-bbbd-c7b45523cff6': ['abdutora na polia', 'glúteo médio'], // Cable Hip Abduction
  '2453de17-da28-4742-a44d-60848f330a34': ['coice no chão'], // Donkey Kick
  '5d179e81-ec1a-4edd-9ade-456e9315fe34': ['afundo reverso', 'passada para trás'], // Dumbbell Reverse Lunge
  'acdbccf6-6f86-407d-9028-766c40e226ff': ['panturrilha no degrau'], // Bodyweight Calf Raises
  '3a51fc0f-58ac-494b-9fa4-cb064fdce131': ['tibial anterior', 'canela', 'shin'], // Tibialis Raises
  '3c476959-eeca-4ad0-98b8-42bc297b3de7': ['abdominal em V', 'jackknife'], // V-up
  'db855012-764f-4f25-899f-ef383ed390f4': ['abdominal cruzado'], // Oblique Crunch
  '40cd4e6c-3675-40c7-8292-008b21be0ffd': ['abdominal na paralela', 'abdominal infra'], // Captain's Chair Knee Raise
  '2330fd79-6fad-49e3-9852-effd793e900b': ['abdominal russo', 'oblíquo'], // Russian Twist
  '11b33142-caee-49aa-8906-79c37f43aa13': ['rotação de tronco na polia', 'oblíquo', 'wood chop'], // Cable Woodchopper
  '0c986f86-c835-4f7f-93cd-aa6577e3d6e6': ['hollow body'], // Hollow Hold
  'f8e989e5-4f81-48a5-8f72-e9bc0a6564f4': ['oblíquo', 'rotary torso'], // Torso Rotation Machine
  '014f619b-94c6-4d48-81f4-aa1485fabc5c': ['inclinação lateral', 'oblíquo'], // Dumbbell Side Bend
}
