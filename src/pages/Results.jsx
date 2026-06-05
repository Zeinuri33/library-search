'use client'

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import Header from "../components/Header";
import Menu from "../components/Menu";
import { Bars3Icon, XMarkIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'


/* ================= OPAC CONFIG ================= */
const OPAC_API = "https://opac.lib.ibrahimy.ac.id/api/BukuApiController.php";
const OPAC_TOKEN = "lib180597";
const COVER_BASE =
  "https://opac.lib.ibrahimy.ac.id/lib/minigalnano/createthumb.php";

/* =========================
   HELPER POTONG SAMPAI TITIK
========================= */
const getCleanSnippet = (htmlSnippet, maxSentence = 2) => {
  if (!htmlSnippet) return "";
  const text = htmlSnippet.replace(/<[^>]+>/g, "");
  const sentences = text.split(".").filter(Boolean);
  return sentences.slice(0, maxSentence).join(". ") + ".";
};

/* =========================
   HIGHLIGHT KEYWORD
========================= */
const highlightText = (text, keyword) => {
  if (!text || !keyword) return text;

  const words = keyword.split(" ").filter(Boolean);
  let result = text;

  words.forEach((word) => {
    const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedWord})`, "gi");
    result = result.replace(
      regex,
      `<span class="text-cyan-500 font-bold">$1</span>`
    );
  });

  return result;
};



/* =========================
   CEK DOI
========================= */
const hasDOI = (bib) =>
  bib?.identifier?.some(
    (id) => id.type?.toLowerCase() === "doi"
  );

export default function Results() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const urlQuery = searchParams.get("q") || "";

  const [inputQuery, setInputQuery] = useState(urlQuery);
  const [searchQuery, setSearchQuery] = useState(urlQuery);

  const [wikiResults, setWikiResults] = useState([]);
  const [doajResults, setDoajResults] = useState([]);
  const [crossrefResults, setCrossrefResults] = useState([]);
  const [bookResults, setBookResults] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [filter, setFilter] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const resultsPerPage = 10;

  /* =========================
     FETCH DATA
  ========================= */
  useEffect(() => {
    if (!searchQuery) return;

    // ✅ Tambahan: reset ke halaman 1 setiap search baru
    setCurrentPage(1);

    const fetchAll = async () => {
      setLoading(true);
      setError(null);

      try {
        /* ========= WIKIPEDIA ========= */
        const wikiEndpoint = `https://id.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srsearch=${encodeURIComponent(
          searchQuery
        )}&srprop=snippet`;

        const wikiRes = await fetch(wikiEndpoint);
        const wikiData = await wikiRes.json();
        setWikiResults(wikiData?.query?.search || []);

        /* ========= DOAJ (TITLE ONLY) ========= */
        const doajEndpoint = `https://doaj.org/api/v2/search/articles/title:${encodeURIComponent(
          `"${searchQuery}"`
        )}?pageSize=20`;

        const doajRes = await fetch(doajEndpoint);
        const doajData = await doajRes.json();

        const doajResults = doajData?.results || [];

        /* ========= CROSSREF (TITLE SEARCH) ========= */
        const crossrefEndpoint = `https://api.crossref.org/works?query.title=${encodeURIComponent(
          searchQuery
        )}&filter=type:journal-article&rows=20`;

        const crossrefRes = await fetch(crossrefEndpoint);
        const crossrefData = await crossrefRes.json();

        const crossrefResults = crossrefData?.message?.items || [];

        /* ========= FORMAT CROSSREF AGAR MIRIP DOAJ ========= */
        const formattedCrossref = crossrefResults.map(item => ({
          bibjson: {
            title: item.title?.[0] || "Tanpa Judul",
            author: item.author?.map(a => ({
              name: `${a.given || ""} ${a.family || ""}`
            })) || [],
            link: item.DOI
              ? [{ url: `https://doi.org/${item.DOI}` }]
              : []
          }
        }));

        /* ========= GABUNGKAN HASIL ========= */
        setDoajResults([...doajResults, ...formattedCrossref]);

        /* ========= BUKU OPAC ========= */
        const bookRes = await fetch(
          `${OPAC_API}?token=${OPAC_TOKEN}&q=${encodeURIComponent(searchQuery)}`
        );
        const bookData = await bookRes.json();
        setBookResults(
          bookData?.status === "success" ? bookData.data : []
        );
      } catch {
        setError("Terjadi kesalahan saat mengambil data.");
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [searchQuery]);

  /* =========================
     SUBMIT SEARCH
  ========================= */
  const handleSearch = (query) => {
    if (!query.trim()) return;

    setSearchQuery(query);
    setInputQuery(query);
    setFilter("all");
    navigate(`/results?q=${encodeURIComponent(query)}`);
  };

  /* =========================
   FILTERED RESULTS
  ========================= */

  const paginate = (data) => {
    const startIndex = (currentPage - 1) * resultsPerPage;
    return data.slice(startIndex, startIndex + resultsPerPage);
  };

  const ibrahimyResults = doajResults.filter((item) =>
    item?.bibjson?.link?.some((l) =>
      l.url?.includes("journal.ibrahimy.ac.id")
    )
  );

  const filteredResults = (() => {
    if (filter === "all") {
      return {
        wiki: wikiResults.slice(0, 1),
        journal: doajResults.slice(0, 5),
        book: bookResults.slice(0, 4),
        ibrahimy: [],
        total: 0,
      };
    }

    if (filter === "article") {
      return {
        wiki: paginate(wikiResults),
        journal: [],
        book: [],
        ibrahimy: [],
        total: wikiResults.length,
      };
    }

    if (filter === "journal") {
      return {
        wiki: [],
        journal: paginate(doajResults),
        book: [],
        ibrahimy: [],
        total: doajResults.length,
      };
    }

    if (filter === "book") {
      return {
        wiki: [],
        journal: [],
        book: paginate(bookResults),
        ibrahimy: [],
        total: bookResults.length,
      };
    }

    if (filter === "ibrahimy") {
      return {
        wiki: [],
        journal: [],
        book: [],
        ibrahimy: paginate(ibrahimyResults),
        total: ibrahimyResults.length,
      };
    }

    return { wiki: [], journal: [], book: [], ibrahimy: [], total: 0 };
  })();

  const totalPages = Math.ceil(filteredResults.total / resultsPerPage);

  const isEmptyResult =
  !loading &&
  !error &&
  filteredResults.wiki.length === 0 &&
  filteredResults.journal.length === 0 &&
  filteredResults.book.length === 0 &&
  filteredResults.ibrahimy.length === 0;

  return (
    <div className="relative min-h-screen bg-white dark:bg-gray-900 overflow-hidden">
      <div className="relative isolate px-6 lg:px-8">

        <Navbar />

        <Header
          query={inputQuery}
          setQuery={setInputQuery}
          onSubmit={handleSearch}
          showSuggestions={true}
        />

        <Menu value={filter} onChange={setFilter} />

        <div className="relative mx-auto max-w-5xl px-6 pb-10 pt-6">
          <h1 className="text-1xl mb-6 text-gray-900 dark:text-white">
            Hasil Pencarian:{" "}
            <span className="text-cyan-500 font-bold">
              {searchQuery}
            </span>
          </h1>

          {loading && <p className="text-gray-500">Memuat hasil...</p>}
          {error && <p className="text-red-500">{error}</p>}

          <ul className="space-y-4 mt-6">

            {/* ================= WIKIPEDIA ================= */}
            {filteredResults.wiki.length > 0 && (
              <>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  Artikel/Ensiklopedia (Wikipedia)
                </p>

                {filteredResults.wiki.map((item) => (
                  <li
                    key={item.pageid}
                    className={`
                      bg-white/70 dark:bg-gray-900/70 backdrop-blur
                      ${filter === "article"
                        ? "pb-5 border-b border-gray-200 dark:border-gray-700 rounded-none"
                        : "border-0"}
                    `}
                  >
                    <a
                      href={`https://id.wikipedia.org/?curid=${item.pageid}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-lg font-semibold text-cyan-500 hover:underline"
                    >
                      <span
                      dangerouslySetInnerHTML={{
                        __html: highlightText(item.title, searchQuery),
                      }}
                    />
                    </a>

                    <span className="ml-2 text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                      Wikipedia
                    </span>

                    <p
                      className="text-gray-700 dark:text-gray-300 mt-2"
                      dangerouslySetInnerHTML={{
                        __html:
                          filter === "all"
                            ? getCleanSnippet(item.snippet, 2)
                            : item.snippet + "...",
                      }}
                    />
                  </li>
                ))}

                {filter === "all" && (
                  <hr className="my-6 border-gray-200 dark:border-gray-700" />
                )}
              </>
            )}

            {/* ================= BUKU ================= */}
            {filteredResults.book.length > 0 && (
              <>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  Buku Perpustakaan
                </p>

                {filteredResults.book.map((b, i) => {
                  const cover =
                    b.image && b.image !== "-"
                      ? b.image
                      : "https://opac.lib.ibrahimy.ac.id/images/default/image.png";

                  return (
                    <li
                      key={i}
                      className={`flex gap-4 pb-5 bg-white/70 dark:bg-gray-900/70 backdrop-blur
                        ${i !== filteredResults.book.length - 1
                          ? "border-b border-gray-200 dark:border-gray-700"
                          : ""}
                      `}
                    >
                      {/* ===== COVER ===== */}
                      <img
                        src={cover}
                        alt={b.title}
                        className="mt-2 w-26 h-39 object-cover rounded shadow-sm"
                      />

                      <div className="flex-1">
                        {/* ===== TITLE ===== */}
                        <a
                          href={b.opac_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-lg font-semibold text-sky-600 hover:underline"
                        >
                          <span
                          dangerouslySetInnerHTML={{
                            __html: highlightText(b.title, searchQuery),
                          }}
                        />
                        </a>

                        <span className="ml-2 text-xs px-2 py-1 rounded-full bg-sky-100 dark:bg-sky-800/40">
                          OPAC
                        </span>

                        {/* ===== PENULIS ===== */}
                        {b.authors && b.authors !== "-" && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {b.authors.split("||").slice(0, 5).map((author, index) => (
                              <button
                                key={index}
                                type="button"
                                onClick={() => handleSearch(author.trim())}
                                className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                              >
                                {author.trim()}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* ===== PENERBIT ===== */}
                        {b.publisher && b.publisher !== "-" && (
                          <div className="mt-2 flex items-start gap-2">
                            <span className="w-20 text-xs font-medium text-gray-500 dark:text-gray-400">
                              Penerbit
                            </span>
                            <span className="text-xs text-gray-600 dark:text-gray-300">
                              : {b.publisher} ({b.year})
                            </span>
                          </div>
                        )}
                        {/* ===== EDISI ===== */}
                        <div className="mt-1 flex items-start gap-2">
                          <span className="w-20 text-xs font-medium text-gray-500 dark:text-gray-400">
                            Edisi
                          </span>
                          <span className="text-xs text-gray-600 dark:text-gray-300">
                            : {b.edition}
                          </span>
                        </div>
                        {/* ===== ISBN ===== */}
                        <div className="mt-1 flex items-start gap-2">
                          <span className="w-20 text-xs font-medium text-gray-500 dark:text-gray-400">
                            ISBN/ISSN
                          </span>
                          <span className="text-xs text-gray-600 dark:text-gray-300">
                            : {b.isbn}
                          </span>
                        </div>
                        {/* ===== FISIK ===== */}
                        <div className="mt-1 flex items-start gap-2">
                          <span className="w-20 text-xs font-medium text-gray-500 dark:text-gray-400">
                            Info Fisik
                          </span>
                          <span className="text-xs text-gray-600 dark:text-gray-300">
                            : {b.collation}
                          </span>
                        </div>
                        {/* ===== NOPANGGIL ===== */}
                        <div className="mt-1 flex items-start gap-2">
                          <span className="w-20 text-xs font-medium text-gray-500 dark:text-gray-400">
                            No.Panggil
                          </span>
                          <span className="text-xs text-gray-600 dark:text-gray-300">
                            : {b.call_number}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}

                {filter === "all" && (
                  <hr className="my-6 border-gray-200 dark:border-gray-700" />
                )}
              </>
            )}

            {/* ================= JURNAL ================= */}
            {filteredResults.journal.length > 0 &&
              (filter === "all" || filter === "journal") && (
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  Jurnal/Artikel Ilmiah (Terindeks DOAJ / DOI)
                </p>
            )}

            {filteredResults.journal.map((item, index) => {
              const bib = item.bibjson;

              return (
                <li
                  key={index}
                  className={`pb-5 bg-white/70 dark:bg-gray-900/70 backdrop-blur
                    ${
                      index !== filteredResults.journal.length - 1
                        ? "border-b border-gray-200 dark:border-gray-700"
                        : ""
                    }
                  `}
                >
                  {/* ===== JUDUL ===== */}
                  <a
                    href={bib.link?.[0]?.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-lg font-semibold text-amber-500 hover:underline"
                  >
                    <span
                    dangerouslySetInnerHTML={{
                      __html: highlightText(bib.title, searchQuery),
                    }}
                  />
                  </a>

                  {/* ===== BADGE ===== */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {bib.journal?.publisher && (
                      <span className="text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-800/40">
                        {bib.journal.publisher}
                      </span>
                    )}
                  </div>

                  {/* ===== INFO JURNAL ===== */}
                  {(bib.journal?.title || bib.year || bib.journal?.issn) && (
                    <div className="mt-4 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                      
                      {/* Label */}
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Publisher
                      </span>

                      {/* Titik dua */}
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        :
                      </span>

                      {/* Content */}
                      <div className="flex flex-wrap items-center gap-2">
                        {bib.journal?.title && (
                          <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                            {bib.journal.title}
                          </span>
                        )}

                        {bib.year && (
                          <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                            {bib.year}
                          </span>
                        )}

                        {bib.journal?.issn?.length > 0 && (
                          <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                            ISSN: {bib.journal.issn.join(", ")}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ===== PENULIS ===== */}
                  {bib.author?.length > 0 && (
                    <div className="mt-2 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                      
                      {/* Label */}
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Penulis
                      </span>

                      {/* Titik dua */}
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        :
                      </span>

                      {/* Content */}
                      <div className="flex flex-wrap items-center gap-2">
                        {bib.author.slice(0, 5).map((a, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSearch(a.name)}
                            className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                          >
                            {a.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ===== SUBJECT ===== */}
                  {bib.subject?.length > 0 && (
                    <div className="mt-2 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                      
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Subject
                      </span>

                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        :
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {bib.subject.slice(0, 6).map((s, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSearch(s.term)}
                            className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                          >
                            {s.term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ===== KATA KUNCI ===== */}
                  {bib.keywords?.length > 0 && (
                    <div className="mt-2 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                      
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Kata kunci
                      </span>

                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        :
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {bib.keywords.slice(0, 6).map((k, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSearch(k)}
                            className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                          >
                            {k}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ===== ABSTRAK ===== */}
                  <p className="text-gray-700 dark:text-gray-300 text-sm mt-3">
                    {bib.abstract
                      ? bib.abstract.slice(0, 300) + "..."
                      : "Tidak ada abstrak."}
                  </p>
                </li>
              );
            })}

            {/* ================= JURNAL IBRAHIMY ================= */}
            {filteredResults.ibrahimy.length > 0 && filter === "ibrahimy" && (
              <>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  Jurnal Universitas Ibrahimy
                </p>

                {filteredResults.ibrahimy.map((item, index) => {
                  const bib = item.bibjson;

                  return (
                    <li
                      key={index}
                      className={`pb-5 bg-white/70 dark:bg-gray-900/70 backdrop-blur
                        ${
                          index !== filteredResults.ibrahimy.length - 1
                            ? "border-b border-gray-200 dark:border-gray-700"
                            : ""
                        }
                      `}
                    >
                      <a
                        href={bib.link?.[0]?.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-lg font-semibold text-amber-500 hover:underline"
                      >
                        <span
                          dangerouslySetInnerHTML={{
                            __html: highlightText(bib.title, searchQuery),
                          }}
                        />
                      </a>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {bib.journal?.publisher && (
                          <span className="text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-800/40">
                            {bib.journal.publisher}
                          </span>
                        )}
                      </div>

                      {(bib.journal?.title || bib.year || bib.journal?.issn) && (
                        <div className="mt-4 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Publisher
                          </span>

                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            :
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {bib.journal?.title && (
                              <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                                {bib.journal.title}
                              </span>
                            )}

                            {bib.year && (
                              <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                                {bib.year}
                              </span>
                            )}

                            {bib.journal?.issn?.length > 0 && (
                              <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
                                ISSN: {bib.journal.issn.join(", ")}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* ===== PENULIS ===== */}
                      {bib.author?.length > 0 && (
                        <div className="mt-2 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                          
                          {/* Label */}
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Penulis
                          </span>

                          {/* Titik dua */}
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            :
                          </span>

                          {/* Content */}
                          <div className="flex flex-wrap items-center gap-2">
                            {bib.author.slice(0, 5).map((a, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSearch(a.name)}
                                className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                              >
                                {a.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* ===== SUBJECT ===== */}
                      {bib.subject?.length > 0 && (
                        <div className="mt-2 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                          
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Subject
                          </span>

                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            :
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {bib.subject.slice(0, 6).map((s, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSearch(s.term)}
                                className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                              >
                                {s.term}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* ===== KATA KUNCI ===== */}
                      {bib.keywords?.length > 0 && (
                        <div className="mt-2 grid grid-cols-[110px_auto_1fr] items-center gap-2">
                          
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Kata kunci
                          </span>

                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            :
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {bib.keywords.slice(0, 6).map((k, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSearch(k)}
                                className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                              >
                                {k}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <p className="text-gray-700 dark:text-gray-300 text-sm mt-3">
                        {bib.abstract
                          ? bib.abstract.slice(0, 300) + "..."
                          : "Tidak ada abstrak."}
                      </p>
                    </li>
                  );
                })}
              </>
            )}

            {isEmptyResult && (
              <div className="flex flex-col items-center justify-center py-16 text-center text-gray-500 dark:text-gray-400">
                <MagnifyingGlassIcon className="w-16 h-16 mb-4 text-gray-400" />

                <p className="text-lg font-medium">
                  Penelusuran tidak ditemukan
                </p>

                <p className="mt-2 text-sm">
                  Coba gunakan kata kunci yang berbeda atau lebih umum.
                </p>
              </div>
            )}
          </ul>
          {/* ================= PAGINATION ================= */}
          {filter !== "all" && totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-8">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((prev) => prev - 1)}
                className="px-3 py-1 text-sm rounded bg-gray-200 dark:bg-gray-700 disabled:opacity-50"
              >
                Prev
              </button>

              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`px-3 py-1 text-sm rounded ${
                    currentPage === i + 1
                      ? "bg-cyan-500 text-white"
                      : "bg-gray-200 dark:bg-gray-700"
                  }`}
                >
                  {i + 1}
                </button>
              ))}

              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((prev) => prev + 1)}
                className="px-3 py-1 text-sm rounded bg-gray-200 dark:bg-gray-700 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
