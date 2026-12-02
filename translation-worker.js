// Public model assets are downloaded on demand. Inference runs entirely in this worker.
import {AutoModelForSeq2SeqLM, AutoTokenizer, PreTrainedTokenizer, env, pipeline} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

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
  if (target !== 'ko') {
    const translate = await pipeline('translation', name, options);
    return async text => {
      const input = target === 'zh-Hans' ? '>>cmn_Hans<< ' + text : text;
      const [result] = await translate(input);
      return result.translation_text;
    };
  }

  // This Marian model has separate English and Korean vocabularies.
  const [model, source, targetTokenizer] = await Promise.all([
    AutoModelForSeq2SeqLM.from_pretrained(name, options),
    AutoTokenizer.from_pretrained(name, {revision}),
    fetch(`https://huggingface.co/${name}/resolve/${revision}/tokenizer_target.json`)
      .then(response => {
        if (!response.ok) throw Error('Could not download the Korean tokenizer');
        return response.json();
      })
  ]);
  const decoder = new PreTrainedTokenizer(targetTokenizer, source.config);
  return async text => {
    const result = await model.generate(source(text));
    return decoder.batch_decode(result, {skip_special_tokens:true})[0];
  };
}

let translator;
self.onmessage = async ({data:{target,text}}) => {
  try {
    translator ??= load(target);
    self.postMessage({text:await (await translator)(text)});
  } catch (error) {
    self.postMessage({error:error.message});
  }
};
