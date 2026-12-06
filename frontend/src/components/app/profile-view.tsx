"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Download, Phone, Trash2, Volume2 } from "lucide-react";
import { useApi } from "@/lib/api/use-api";
import { Button, ButtonLink, buttonClass } from "@/components/shared/button";
import { helpContent } from "@/content/help";
import { temanContent } from "@/content/teman";
import type { Profile } from "@/lib/api/types";
import { locales, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getVoiceChoice, setVoiceChoice, SPEECH_VOICES, type SpeechVoice } from "@/lib/voice/voice-choice";
import { TermsText } from "./terms-text";

// My profile: name, language, my data (download / delete), the terms, and help lines.
export function ProfileView({ locale }: { locale: Locale }) {
  const copy = temanContent[locale];
  const helplines = helpContent[locale].helplines;
  const api = useApi();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [showTerms, setShowTerms] = useState(false);
  const [voice, setVoice] = useState<SpeechVoice>(getVoiceChoice);
  const [playing, setPlaying] = useState<SpeechVoice | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  const listen = async (option: SpeechVoice) => {
    setVoice(option);
    setVoiceChoice(option);
    audioRef.current?.pause();
    setPlaying(option);
    try {
      const blob = await api.speak(copy.profile.voiceSample(name.trim() || null), option);
      const audio = new Audio(URL.createObjectURL(blob));
      audioRef.current = audio;
      audio.onended = () => setPlaying((current) => (current === option ? null : current));
      await audio.play();
    } catch {
      setPlaying(null);
      setStatus(copy.profile.voiceFailed);
    }
  };

  useEffect(() => {
    api
      .profile()
      .then((view) => {
        setProfile(view.profile);
        setName(view.profile?.name ?? "");
      })
      .catch(() => setStatus(copy.profile.offline));
  }, [api, copy.profile.offline]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      // Keeps any answers already saved; only the name (and reply language) change here.
      const saved = await api.saveProfile({
        name: name.trim() || undefined,
        language: profile?.language ?? locale,
        struggles: profile?.struggles ?? [],
        bestEnergyTime: profile?.bestEnergyTime ?? undefined,
        lifeArea: profile?.lifeArea ?? undefined,
        tone: profile?.tone ?? "gentle",
      });
      setProfile(saved);
      setStatus(copy.profile.saved);
    } catch {
      setStatus(copy.profile.offline);
    }
  };

  const exportData = async () => {
    try {
      const data = await api.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "teman-data.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setStatus(copy.profile.offline);
    }
  };

  const deleteAll = async () => {
    if (!window.confirm(copy.profile.deleteConfirm)) return;
    try {
      await api.deleteAll();
      setProfile(null);
      setName("");
      setStatus(copy.profile.deleted);
    } catch {
      setStatus(copy.profile.offline);
    }
  };

  return (
    <div className="flex w-full max-w-xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-2xl">
      <form onSubmit={save} className="flex flex-col gap-4 card rounded-frame p-5">
        <label htmlFor="profile-name" className="text-lg font-medium">
          {copy.profile.nameLabel}
        </label>
        <input
          id="profile-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          placeholder={copy.profile.namePlaceholder}
          className="field rounded-full px-6 py-4 text-lg outline-none placeholder:text-slate/70"
        />
        <Button type="submit" tone="primary" className="self-start">
          {copy.profile.save}
        </Button>
        <p aria-live="polite" className="min-h-6 text-base text-teal-dark">
          {status}
        </p>
      </form>

      <section className="flex flex-col gap-3 card rounded-frame p-5">
        <h2 className="text-lg font-medium">{copy.profile.voiceTitle}</h2>
        <p className="text-lg text-slate">{copy.profile.voiceText}</p>
        <ul className="flex flex-col gap-2">
          {SPEECH_VOICES.map((option) => (
            <li key={option}>
              <Button
                onClick={() => void listen(option)}
                aria-pressed={option === voice}
                tone={option === voice ? "selected" : "soft"}
                className="min-h-16 w-full justify-between rounded-frame py-2 text-left"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="capitalize">{option}</span>
                  <span className={cn("text-base font-normal", option === voice ? "text-teal-dark/80" : "text-slate")}>
                    {copy.profile.voiceOptions[option]}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 text-base normal-case">
                  {option === voice && playing !== option && <Check aria-hidden size={18} />}
                  {playing === option ? (
                    <Volume2 aria-hidden size={18} className="animate-pulse" />
                  ) : (
                    <span className={cn(option === voice ? "text-teal-dark" : "text-slate")}>
                      {option === voice ? copy.profile.voiceChosen : copy.profile.voiceListen}
                    </span>
                  )}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3 card rounded-frame p-5">
        <h2 className="text-lg font-medium">{copy.profile.languageLabel}</h2>
        <div className="grid grid-cols-2 gap-2">
          {locales.map((option) => (
            <ButtonLink
              key={option}
              href={`/${option}/profile`}
              aria-current={option === locale ? "true" : undefined}
              tone={option === locale ? "selected" : "soft"}
            >
              {copy.profile.languages[option]}
            </ButtonLink>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3 card rounded-frame p-5">
        <h2 className="text-lg font-medium">{copy.profile.dataTitle}</h2>
        <p className="text-lg text-slate">{copy.profile.dataText}</p>
        <Button onClick={() => void exportData()} className="justify-start">
          <Download aria-hidden size={22} />
          {copy.profile.exportData}
        </Button>
        <Button tone="danger" onClick={() => void deleteAll()} className="justify-start">
          <Trash2 aria-hidden size={22} />
          {copy.profile.deleteData}
        </Button>
      </section>

      <section className="flex flex-col gap-3 card rounded-frame p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium">{copy.profile.termsTitle}</h2>
          <Button size="sm" onClick={() => setShowTerms((value) => !value)} aria-expanded={showTerms}>
            {showTerms ? copy.profile.termsHide : copy.profile.termsShow}
          </Button>
        </div>
        {showTerms && <TermsText terms={copy.terms} />}
      </section>

      <section className="flex flex-col gap-3 card rounded-frame p-5">
        <h2 className="text-lg font-medium">{copy.profile.helpTitle}</h2>
        <p className="text-lg text-slate">{copy.profile.helpText}</p>
        <a
          href="tel:999"
          className="flex min-h-14 items-center gap-3 rounded-full border border-white/40 bg-chip-end px-6 text-lg font-semibold text-white shadow-chip"
        >
          <Phone aria-hidden size={22} />
          {copy.profile.emergency}
        </a>
        <ul className="flex flex-col gap-2">
          {helplines.map((line) => (
            <li key={line.name}>
              <a href={`tel:${line.dial}`} className={buttonClass("soft", "md", "w-full flex-col items-start gap-0 rounded-frame py-3 font-normal")}>
                <span className="text-lg font-medium">
                  {line.name} · {line.number}
                </span>
                <span className="text-base text-slate">{line.hours}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
