// Public model assets are downloaded on demand. Inference runs entirely in this worker.
import {AutoModelForSeq2SeqLM, AutoTokenizer, PreTrainedTokenizer, env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;

const models = {
  ko: ['teamwon/opus-mt-en-ko-onnx', '02880a71a90306e381027ce6621e38d262fef479'],
  ja: ['Xenova/opus-mt-en-jap', '9d418190be3aa945eae5bab1bd96bc5e349ad784'],
  'zh-Hans': ['Xenova/opus-mt-en-zh', '046f55aec303cdee3e0318604406d4df20f1e8ea']
};

async function load(target) {
  const [name, revision] = models[target];
  const options = {revision, device:'wasm', dtype:'q8'};
  const [model, source] = await Promise.all([
    AutoModelForSeq2SeqLM.from_pretrained(name, options),
    AutoTokenizer.from_pretrained(name, {revision})
  ]);
  let decoder = source;
  if (target === 'ko') {
    // This Marian model has separate English and Korean vocabularies.
    const response = await fetch(`https://huggingface.co/${name}/resolve/${revision}/tokenizer_target.json`);
    if (!response.ok) throw Error('Could not download the Korean tokenizer');
    decoder = new PreTrainedTokenizer(await response.json(), source.config);
  }

  return async (text, retry) => {
    const input = target === 'zh-Hans' ? '>>cmn_Hans<< ' + text : text;
    const generation = retry ? {no_repeat_ngram_size:3,repetition_penalty:1.15} : {};
    const result = await model.generate({...source(input), ...generation});
    const [ids] = result.tolist();
    if (!ids?.length) throw Error('The translation returned no tokens');
    const {decoder_start_token_id:start,pad_token_id:pad,eos_token_id:eos} = model.config;
    // Strip generation framing only. Unknown IDs must remain visible to validation.
    if ([start,pad].some(id => id != null && BigInt(id) === BigInt(ids[0]))) ids.shift();
    const endings = [pad,...(Array.isArray(eos) ? eos : [eos])].filter(id => id != null).map(BigInt);
    while (ids.length && endings.includes(BigInt(ids.at(-1)))) ids.pop();
    const unknown = decoder.model.unk_token_id;
    if (unknown != null && ids.some(id => BigInt(id) === BigInt(unknown))) throw Error('The translation contained unknown tokens');
    return decoder.decode(ids,{skip_special_tokens:false});
  };
}

let translator;
self.onmessage = async ({data:{target,text,retry}}) => {
  try {
    translator ??= load(target);
    self.postMessage({text:await (await translator)(text,retry)});
  } catch (error) {
    self.postMessage({error:error.message});
  }
};
