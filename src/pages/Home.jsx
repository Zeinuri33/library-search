'use client'

import { useEffect, useState } from 'react'
import { useNavigate } from "react-router-dom"; // untuk navigasi ke Results.jsx
import { Dialog, DialogPanel } from '@headlessui/react'
import { Bars3Icon, XMarkIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import Navbar from "../components/Navbar";

/* ================= OPAC CONFIG ================= */
const OPAC_API = "https://opac.lib.ibrahimy.ac.id/api/BukuApiController.php";
const OPAC_TOKEN = "lib180597";

const placeholder = [
    "Cari buku",
    "Cari artikel",
    "Cari topik",
    "Cari penulis",
]

/* ================= TYPING PLACEHOLDER ================= */
function useTypingPlaceholder(words, speed = 80, delay = 1500) {
  const [text, setText] = useState("");
  const [wordIndex, setWordIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(true);

  useEffect(() => {
    const current = words[wordIndex];
    let timeout;

    if (!isDeleting && text.length < current.length) {
      timeout = setTimeout(() => setText(current.slice(0, text.length + 1)), speed);
    } else if (isDeleting && text.length > 0) {
      timeout = setTimeout(() => setText(current.slice(0, text.length - 1)), speed / 2);
    } else if (!isDeleting && text === current) {
      timeout = setTimeout(() => setIsDeleting(true), delay);
    } else if (isDeleting && text === "") {
      setIsDeleting(false);
      setWordIndex(prev => (prev + 1) % words.length);
    }

    return () => clearTimeout(timeout);
  }, [text, isDeleting, wordIndex, words, speed, delay]);

  useEffect(() => {
    const blink = setInterval(() => setCursorVisible(v => !v), 500);
    return () => clearInterval(blink);
  }, []);

  return text + (cursorVisible ? "|" : "");
}

export default function Home() {
  const typingPlaceholder = useTypingPlaceholder(placeholder);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const navigate = useNavigate();

  /* ================= FETCH SUGGESTIONS ================= */
  useEffect(() => {
    if (!query) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }

    const fetchSuggestions = async () => {
      try {
        /* ===== OPAC (BUKU) ===== */
        const bookRes = await fetch(
          `${OPAC_API}?token=${OPAC_TOKEN}&q=${encodeURIComponent(query)}`
        );
        const bookData = await bookRes.json();

        const bookSuggestions =
          bookData?.status === "success"
            ? bookData.data.slice(0, 5).map(b => ({
                title: b.title,
                source: "Buku",
              }))
            : [];

        /* ===== WIKIPEDIA ===== */
        const wikiRes = await fetch(
          `https://id.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srsearch=${encodeURIComponent(query)}`
        );
        const wikiData = await wikiRes.json();

        const wikiSuggestions =
          wikiData?.query?.search?.slice(0, 5).map(item => ({
            title: item.title,
            source: "Ensiklopedia",
          })) || [];

        /* ===== DOAJ ===== */
        const doajRes = await fetch(
          `https://doaj.org/api/v2/search/articles/title:${encodeURIComponent(query)}?pageSize=5`
        );
        const doajData = await doajRes.json();

        const doajSuggestions =
          doajData?.results?.map(item => ({
            title: item.bibjson.title,
            source: "Jurnal",
          })) || [];

          /* ===== CROSSREF (DOI) ===== */
        const doiRes = await fetch(
          `https://api.crossref.org/works?query.title=${encodeURIComponent(query)}&rows=5`
        );
        const doiJson = await doiRes.json();

        const doiSuggestions =
          doiJson?.message?.items
            ?.map((item) => ({
              title: item.title?.[0],
              source: "Artikel",
            }))
            .filter((item) => item.title) || [];

        /* ===== GABUNGKAN (PRIORITAS BUKU) ===== */
        setSuggestions([
          ...bookSuggestions,
          ...wikiSuggestions,
          ...doajSuggestions,
        ]);
      } catch (err) {
        console.error(err);
        setSuggestions([]);
      }
    };

    const debounce = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(debounce);
  }, [query]);

  /* ================= SUBMIT ================= */
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!query) return;
    navigate(`/results?q=${encodeURIComponent(query)}`);
  };

    // ⚡ navigasi keyboard untuk suggestion
    const handleKeyDown = (e) => {
        if (!suggestions.length) return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((prev) => (prev + 1) % suggestions.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        } else if (e.key === "Enter" && activeIndex >= 0) {
            e.preventDefault();
            setQuery(suggestions[activeIndex].title)
            navigate(`/results?q=${encodeURIComponent(suggestions[activeIndex].title)}`)
        }
    };

    // TAMBAHAN: HIGHLIGHT KATA PENCARIAN
    const highlightMatch = (text, query) => {
    if (!query) return text;

    const regex = new RegExp(`(${query})`, "ig");
    const parts = text.split(regex);

    return parts.map((part, i) =>
        regex.test(part) ? (
        <span
            key={i}
            style={{ color: "#06b6d4", fontWeight: 600 }} // cyan-500
        >
            {part}
        </span>
        ) : (
        part
        )
    );
    };

  return (
    <div className="relative min-h-screen bg-white dark:bg-gray-950 overflow-hidden">
        <div className="bg-white dark:bg-gray-900">
        
        <Navbar/>

        <div className="relative isolate px-6 lg:px-8">
            <div
            aria-hidden="true"
            className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80"
            >
            <div
                style={{
                clipPath:
                    'polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)',
                }}
                className="relative left-[calc(50%-11rem)] aspect-1155/678 w-144.5 -translate-x-1/2 rotate-30 bg-linear-to-tr from-[#00e6d2] to-[#122347] opacity-30 sm:left-[calc(50%-30rem)] sm:w-288.75"
            />
            </div>
            <div className="mx-auto max-w-2xl min-h-screen flex flex-col justify-center pb-4">
              <div className="hidden sm:mb-8 sm:flex sm:justify-center">
                  <div className="relative rounded-xl px-3 py-1 text-sm/6 text-gray-600 ring-1 ring-gray-900/10 hover:ring-gray-900/20 dark:text-gray-400 dark:ring-white/10 dark:hover:ring-white/20">
                  Perpustakaan{' '}
                  <a href="https://www.lib.ibrahimy.ac.id/" className="font-semibold text-sky-500">
                      <span aria-hidden="true" className="absolute inset-0" />
                      Ibrahimy<span aria-hidden="true"></span>
                  </a>
                  </div>
              </div>
              <div className="text-center">
                  <h1 className="text-5xl font-semibold tracking-tight text-balance text-gray-900 sm:text-7xl dark:text-white">
                  Ibrahimy Digital Library
                  </h1>
                  <p className="mt-8 text-lg font-normal text-pretty text-gray-500 sm:text-xl/8 dark:text-gray-400">
                  Digilib Perpustakaan Ibrahimy memudahkan pengguna mengakses dan menelusuri koleksi digital perpustakaan.
                  </p>
                  <form onSubmit={handleSearchSubmit} className="mt-10 flex justify-center">
                  <div className="w-full max-w-xl flex gap-2 relative">
                      {/* SEARCH BAR CONTAINER */}
                      <div className="relative w-full max-w-xl">
                      <input
                          type="text"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          onFocus={() => typing.setIsDeleting(false)}
                          onKeyDown={handleKeyDown}  // arrow + enter
                          placeholder={typingPlaceholder}
                          className="w-full rounded-xl bg-white dark:bg-gray-900 border border-gray-300 dark:border-cyan-500 px-5 py-3 pr-24 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                      />
                      {/* TOMBOL RESET INPUT */}
                      {query.length > 0 && (
                      <button
                          type="button"
                          onClick={() => setQuery("")}
                          className="absolute right-22 top-1/2 -translate-y-1/2 text-gray-300 dark:text-gray-500 hover:text-gray-800 dark:hover:text-gray-100 transition"
                      >
                          <XMarkIcon className="w-5 h-5" aria-hidden="true" />
                      </button>
                      )}

                      {/* BUTTON DI DALAM INPUT, DIKANAN */}
                      <button
                          type="submit"
                          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg bg-sky-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition"
                      >
                          Cari
                      </button>
                      </div>

                      {/* ⚡ AUTOCOMPLETE SUGGESTIONS */}
                      {suggestions.length > 0 && (
                      <ul className="absolute top-full left-0 mt-1 w-full bg-white dark:bg-gray-900 border border-gray-300 dark:border-cyan-500 rounded-xl overflow-y-auto shadow-lg text-left z-50 max-h-60 scrollbar-hide">
                          {suggestions.map((sug, idx) => (
                          <li
                              key={idx}
                              ref={(el) => {
                                  if (idx === activeIndex && el) {
                                  el.scrollIntoView({ block: "nearest" });
                                  }
                              }}
                              className={`px-5 py-3 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 ${
                                  idx === activeIndex ? "bg-gray-100 dark:bg-gray-800" : ""
                              }`}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onMouseLeave={() => setActiveIndex(-1)}
                              onClick={() =>
                                  navigate(`/results?q=${encodeURIComponent(sug.title)}`)
                              }
                              >
                              <div className="flex justify-between items-center">
                                  <span>
                                  {highlightMatch(sug.title, query)}
                                  </span>

                                  <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                                  {sug.source}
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
            <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[calc(100%-13rem)] -z-10 transform-gpu overflow-hidden blur-3xl sm:top-[calc(100%-30rem)]"
            >
            <div
                style={{
                clipPath:
                    'polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)',
                }}
                className="relative left-[calc(50%+3rem)] aspect-1155/678 w-144.5 -translate-x-1/2 bg-linear-to-tr from-[#00e6d2] to-[#145cf8] opacity-30 sm:left-[calc(50%+36rem)] sm:w-288.75"
            />
            </div>
        </div>
        </div>
    </div>
  )
}
