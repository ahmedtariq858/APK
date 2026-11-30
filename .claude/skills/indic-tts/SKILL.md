---
name: indic-tts
description: Text-to-speech for Indian languages using the open-source FastPitch + HiFi-GAN models from gokulkarthik/text2speech (AI4Bharat Indic-TTS, ICASSP 2023). Use when the user wants to synthesize speech (generate audio / voiceover / WAV) in Assamese, Bengali, Bodo, Gujarati, Hindi, Kannada, Malayalam, Manipuri, Marathi, Odia, Rajasthani, Tamil or Telugu, or wants to set up, train, fine-tune or evaluate these TTS models.
---

# Indic TTS (FastPitch + HiFi-GAN)

Source: https://github.com/gokulkarthik/text2speech (built on Coqui TTS).
Pretrained checkpoints: https://github.com/AI4Bharat/Indic-TTS/releases/tag/v1-checkpoints-release

## Language codes

| Language | Code | Language | Code |
|---|---|---|---|
| Assamese | `as` | Malayalam | `ml` |
| Bengali | `bn` | Manipuri | `mni` |
| Bodo | `brx` | Marathi | `mr` |
| Gujarati | `gu` | Odia | `or` |
| Hindi | `hi` | Rajasthani | `raj` |
| Kannada | `kn` | Tamil | `ta` |
| Telugu | `te` | English | `en` |

## 1. Quick inference (most common request)

Only needs Coqui TTS and a downloaded checkpoint; no training setup.

```bash
sudo apt-get install -y libsndfile1-dev
# Coqui TTS does not install on Python 3.12+; use a 3.11 env (tested with TTS 0.22.0, torch 2.5.1)
uv venv -p 3.11 tts-env
VIRTUAL_ENV=tts-env uv pip install "torch<2.6" "torchaudio<2.6" "transformers<4.50" TTS
# then run with tts-env/bin/python
```

Checkpoints download directly (~1.5 GB per language):
`curl -L -O https://github.com/AI4Bharat/Indic-TTS/releases/download/v1-checkpoints-release/<LANG>.zip`

The shipped `fastpitch/config.json` points `speakers_file` at `models/v1/<LANG>/fastpitch/speakers.pth`;
fix it before synthesizing:
`sed -i "s#models/v1/<LANG>/fastpitch/speakers.pth#$PWD/<LANG>/fastpitch/speakers.pth#g" <LANG>/fastpitch/config.json`

Download and unzip the checkpoint for the language (e.g. `hi.zip`) from the
release page above. Each one has this layout:

```
<LANG>/fastpitch/best_model.pth
<LANG>/fastpitch/config.json
<LANG>/fastpitch/speakers.pth      # multi-speaker (male/female)
<LANG>/hifigan/best_model.pth
<LANG>/hifigan/config.json
```

Synthesize:

```bash
python3 -m TTS.bin.synthesize --text "नमस्ते, आप कैसे हैं?" \
    --model_path hi/fastpitch/best_model.pth \
    --config_path hi/fastpitch/config.json \
    --vocoder_path hi/hifigan/best_model.pth \
    --vocoder_config_path hi/hifigan/config.json \
    --speaker_idx female \
    --out_path out.wav
```

Notes:
- Models are jointly trained on male and female speakers; pick with `--speaker_idx male|female`.
  If the speaker name is rejected, list valid ones with `--list_speaker_idxs`.
- If `config.json` holds absolute paths for `speakers_file`, edit it to point to the
  local `speakers.pth`.
- Input text must be in the language's native script (no transliteration); the models use
  characters, not phonemes.
- Long text: split by sentence, synthesize each, then concatenate (e.g. with `sox` or `ffmpeg`).
- CPU inference works; a GPU is only needed for training (`--use_cuda true` to use one).

Python API alternative:

```python
from TTS.utils.synthesizer import Synthesizer
syn = Synthesizer(
    tts_checkpoint="hi/fastpitch/best_model.pth", tts_config_path="hi/fastpitch/config.json",
    vocoder_checkpoint="hi/hifigan/best_model.pth", vocoder_config="hi/hifigan/config.json",
    use_cuda=False)
wav = syn.tts("नमस्ते", speaker_name="female")
syn.save_wav(wav, "out.wav")
```

## 2. Full research setup (training / fine-tuning)

```bash
conda create -n tts-env && conda activate tts-env
pip3 install -U torch torchvision torchaudio
git clone https://github.com/gokulkarthik/Trainer && pip3 install -e ./Trainer[all]
git clone https://github.com/gokulkarthik/TTS && pip3 install -e ./TTS[all]
git clone https://github.com/gokulkarthik/text2speech && cd text2speech
pip3 install -r requirements.txt
```

The forks of Trainer and TTS carry fixes (wandb logger, epoch logging, multi-output
`synthesize.py`); use them rather than upstream.

### Data
1. Convert the IndicTTS dataset to LJSpeech format with `preprocessing/FormatDataset-IndicTTS.ipynb`
   (`metadata.csv` + `wavs/`).
2. Check suitability with `preprocessing/AnalyzeDataset-IndicTTS.ipynb`.
3. Set `--dataset_path` in `main.py` (default is a cluster path marked `#CHANGE`).

### Train the acoustic model (FastPitch, the paper's best choice)

See `configs/train_fastpitch.sh`. Key flags for `main.py`:
`--dataset_name indictts --language <code> --speaker all --model fastpitch
--hidden_channels 512 --use_speaker_embedding t --use_aligner t --batch_size 32
--epochs 2500 --lr 0.0001 --lr_scheduler NoamLR --mixed_precision t --output_path <dir>`

Other models: `glowtts`, `vits`, `tacotron2`, `aligntts` (`configs/train_*.sh`).
Fine-tune from a checkpoint with `--pretrained_checkpoint_path`.

### Train the vocoder (HiFi-GAN)

```bash
CUDA_VISIBLE_DEVICES=0 python3 vocoder.py --dataset_name indictts --language <code> \
    --speaker all --batch_size 32 --batch_size_eval 32 --epochs 5000 --mixed_precision t
```

Update `CUDA_VISIBLE_DEVICES` in `run.sh` and `configs/*.sh`, then run `sh run.sh`.

### Evaluate
- Mel cepstral distortion: `python3 scripts/evaluate_mcd.py <synth_wav_dir> <ref_wav_dir>`
- Pitch error: `python3 scripts/evaluate_f0.py <synth_wav_dir> <ref_wav_dir>`
- Batch synthesis of test sentences: `configs/test_fastpitch.sh` (`test_sentences/{en,hi,ta}.txt`).

## Recommendations from the paper
- Monolingual FastPitch + HiFi-GAN V1, trained jointly on male + female speakers, works best.
- Each language's model beats earlier systems on MOS, so prefer these checkpoints for Indic speech.
