'use client'

import { useEffect, useState, useRef } from "react";
import { XMarkIcon, MagnifyingGlassIcon } from "@heroicons/react/20/solid";

/* ================= OPAC CONFIG ================= */
const OPAC_API = "https://opac.lib.ibrahimy.ac.id/api/BukuApiController.php";
const OPAC_TOKEN = "lib180597";

export default function Header({
  query,
  setQuery,
  onSubmit,
  showSuggestions = true,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isFocused, setIsFocused] = useState(false);

  const itemRefs = useRef([]);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  const normalizeQuery = (q) =>
    typeof q === "string" ? q : q?.title || "";

  /* =========================
     CLICK DI LUAR SEARCH BAR
  ========================= */
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsFocused(false);
        setSuggestions([]);
        setActiveIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* =========================
     FETCH BUKU + ARTIKEL + JURNAL
  ========================= */
  useEffect(() => {
    if (!query || !showSuggestions || !isFocused) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();

    const fetchSuggestions = async () => {
      try {
        const q = normalizeQuery(query);

        /* ================= BUKU (OPAC) ================= */
        const bookRes = await fetch(
          `${OPAC_API}?token=${OPAC_TOKEN}&q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        const bookJson = await bookRes.json();
        const bookResults =
          bookJson?.status === "success"
            ? bookJson.data.slice(0, 5).map((item) => ({
                title: item.title,
                source: "Buku",
              }))
            : [];

        /* ================= WIKIPEDIA ================= */
        const wikiRes = await fetch(
          `https://id.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srsearch=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        const wikiJson = await wikiRes.json();
        const wikiResults =
          wikiJson?.query?.search?.slice(0, 5).map((item) => ({
            title: item.title,
            source: "Ensiklopedia",
          })) || [];

        /* ================= DOAJ (TITLE ONLY) ================= */
        const doajRes = await fetch(
          `https://doaj.org/api/v2/search/articles/title:${encodeURIComponent(
            `"${q}"`
          )}?pageSize=5`,
          { signal: controller.signal }
        );

        const doajJson = await doajRes.json();

        const doajResults =
          doajJson?.results
            ?.map((item) => ({
              title: item.bibjson?.title,
              source: "Jurnal",
            }))
            .filter((item) => item.title) || [];

        /* ================= DOI (CROSSREF) ================= */
        const doiRes = await fetch(
          `https://api.crossref.org/works?query.title=${encodeURIComponent(q)}&rows=5`,
          { signal: controller.signal }
        );
        const doiJson = await doiRes.json();
        const doiResults =
          doiJson?.message?.items
            ?.map((item) => ({
              title: item.title?.[0],
              source: "Artikel",
            }))
            .filter((item) => item.title) || [];

        /* ================= GABUNG (PRIORITAS BUKU) ================= */
        setSuggestions([
          ...bookResults,
          ...wikiResults,
          ...doajResults,
          ...doiResults,
        ]);
      } catch {}
    };

    fetchSuggestions();
    return () => controller.abort();
  }, [query, showSuggestions, isFocused]);

  /* =========================
     AUTO SCROLL ACTIVE ITEM
  ========================= */
  useEffect(() => {
    if (activeIndex >= 0 && itemRefs.current[activeIndex]) {
      itemRefs.current[activeIndex].scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [activeIndex]);

  /* =========================
     KEYBOARD HANDLER
  ========================= */
  const handleKeyDown = (e) => {
    if (!suggestions.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    }

    if (e.key === "Enter") {
      e.preventDefault();

      const selected =
        activeIndex >= 0 ? suggestions[activeIndex].title : query;

      setQuery(selected);
      setSuggestions([]);
      setActiveIndex(-1);
      setIsFocused(false);

      onSubmit(selected);
    }
  };

  return (
    <div className="relative" ref={wrapperRef}>
      {/* BACKGROUND GRADIENT */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl"
      >
        <div
          className="relative left-1/2 -translate-x-1/2 aspect-1155/678 w-xl
                     rotate-30 bg-linear-to-tr from-cyan-400 to-indigo-600 opacity-30"
        />
      </div>

      {/* CONTENT */}
      <div className="mx-auto max-w-5xl min-h-[50vh] flex flex-col justify-center items-center px-6 text-center">
        <h1 className="text-5xl sm:text-7xl tracking-tight text-gray-900 dark:text-white">
          Ibrahimy Digilib.
        </h1>

        <p className="mt-10 text-lg text-gray-600 font-light dark:text-gray-400">
          Penelusuran artikel, jurnal, buku, dan koleksi digital.
        </p>

        {/* SEARCH */}
        <form
        onSubmit={(e) => {
          e.preventDefault();
          setSuggestions([]);
          setActiveIndex(-1);
          setIsFocused(false);

          inputRef.current?.blur(); // ✅ KELUARKAN KURSOR

          onSubmit(normalizeQuery(query));
        }}
          className="mt-7 w-full max-w-5xl"
        >
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setIsFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(-1);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Cari buku, artikel, atau pengetahuan..."
              className="w-full rounded-xl bg-white dark:bg-gray-900
                         border border-gray-300 dark:border-cyan-500 px-5 py-3 pr-24
                         text-gray-900 dark:text-gray-100
                         placeholder-gray-400 dark:placeholder-gray-500
                         focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
            />

            {/* CLEAR */}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSuggestions([]);
                  setActiveIndex(-1);
                }}
                className="absolute right-21 top-1/2 -translate-y-1/2
                           text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            )}

            {/* BUTTON */}
            <button
              type="submit"
              className="absolute right-1 top-1/2 -translate-y-1/2
                         rounded-lg bg-sky-500 px-6 py-2.5 text-sm font-semibold
                         text-white hover:bg-sky-600 transition"
            >
              Cari
            </button>

            {/* SUGGESTIONS */}
            {isFocused && suggestions.length > 0 && (
              <ul className="absolute z-20 mt-2 max-h-64 w-full overflow-y-auto
                             rounded-xl border border-gray-200 dark:border-gray-700
                             bg-white dark:bg-gray-900 text-left shadow-lg">
                {suggestions.map((item, index) => (
                  <li
                    key={`${item.source}-${item.title}-${index}`}
                    ref={(el) => (itemRefs.current[index] = el)}
                    onClick={() => {
                      setQuery(item.title);
                      setSuggestions([]);
                      setActiveIndex(-1);
                      setIsFocused(false);

                      inputRef.current?.blur(); // ✅ blur juga di sini

                      onSubmit(item.title);
                    }}
                    className={`px-5 py-3 cursor-pointer
                      ${
                        index === activeIndex
                          ? "bg-sky-100 dark:bg-sky-800/40"
                          : "hover:bg-gray-100 dark:hover:bg-gray-800"
                      }`}
                  >
                    <div className="flex justify-between items-center">
                      <span>{item.title}</span>
                      <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                        {item.source}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
