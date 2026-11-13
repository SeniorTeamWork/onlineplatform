import { useRef, useState } from "react";

import {
  Pencil,
  Trash2,
  Plus,
  Upload,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Monitor,
  Sparkles,
  PlayCircle,
} from "lucide-react";

import { useApp } from "../context/AppContext";
import {
  cloudEnabled,
  uploadCloudFile,
} from "../services/cloud";
import { uid, putFile } from "../services/db";

import CourseManager from "../components/CourseManager";
import CourseDeletePanel from "../components/CourseDeletePanel";

import "./Admin.css";
import "./AdminLessonsCourses.css";

const blank = () => ({
  id: uid(),
  title: "",
  description: "",
  duration: 15,
  task: "",
  video: "",
  fileId: "",
  published: false,
  questions: [],
  materials: [],
});

export default function AdminLessons() {
  const {
    data,
    update,
    command,
    notify,
    saving,
  } = useApp();

  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [file, setFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [materials, setMaterials] = useState([null, null, null]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [deletingId, setDeletingId] = useState(null);

  const fileOwner = useRef(null);
  const deleting = useRef(false);
  const saveLock = useRef(false);

  const courses = data.courses || [];
  const lessons = data.lessons || [];

  const selectedCourse = courses.find(
    (course) => course.id === selectedCourseId
  );

  const visibleLessons = selectedCourse
    ? lessons.filter(
        (lesson) => lesson.courseId === selectedCourse.id
      )
    : [];

  const blocked = busy || saving || deletingId !== null;

  function openCourse(courseId) {
    if (blocked || deleting.current) return;
    setSelectedCourseId(courseId);
  }

  function backToCourses() {
    if (blocked || deleting.current) return;
    setSelectedCourseId(null);
  }

  function edit(lesson) {
    if (blocked || deleting.current) return;

    setDraft({
      ...structuredClone(lesson),
      fileId: lesson.fileId || "",
      video: lesson.video || "",
      questions: structuredClone(lesson.questions || []),
      materials: structuredClone(lesson.materials || []),
    });

    fileOwner.current = null;
    setFileInputKey((value) => value + 1);
    setFile(null);
    setMaterials([null, null, null]);
    setError("");
    setProgress(0);
  }

  function addLesson() {
    edit({
      ...blank(),
      courseId: selectedCourse?.id || courses[0]?.id || "",
    });
  }

  function closeEditor() {
    if (busy || saveLock.current) return;
    setDraft(null);
  }

  function field(key, value) {
    setDraft((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function question(id, key, value) {
    setDraft((previous) => ({
      ...previous,
      questions: previous.questions.map((item) =>
        item.id === id
          ? { ...item, [key]: value }
          : item
      ),
    }));
  }

  function addQuestion() {
    setDraft((previous) => ({
      ...previous,
      questions: [
        ...previous.questions,
        {
          id: uid(),
          text: "",
          options: ["", "", "", ""],
          correct: 0,
        },
      ],
    }));
  }

  function clearVideo() {
    setFile(null);
    fileOwner.current = null;
    setFileInputKey((value) => value + 1);

    setDraft((previous) => ({
      ...previous,
      fileId: "",
      video: "",
    }));
  }

  async function save(event) {
    event.preventDefault();

    if (
      !draft ||
      blocked ||
      deleting.current ||
      saveLock.current
    ) {
      return;
    }

    setError("");

    if (file && fileOwner.current !== draft.id) {
      setError("Ushbu dars uchun videoni qayta tanlang.");
      return;
    }

    if (
      !courses.some(
        (course) => course.id === draft.courseId
      )
    ) {
      setError("Kursni tanlang.");
      return;
    }

    if (
      draft.video &&
      !/^https:\/\//i.test(draft.video)
    ) {
      setError(
        "Video manzili https:// bilan boshlanishi kerak."
      );
      return;
    }

    if (
      file &&
      (
        !/\.(mp4|webm)$/i.test(file.name) ||
        file.size <= 0
      )
    ) {
      setError(
        "Bo‘sh bo‘lmagan MP4 yoki WebM video tanlang."
      );
      return;
    }

    if (
      draft.published &&
      !draft.questions.length
    ) {
      setError(
        "Faol dars uchun kamida bitta test savoli kiriting."
      );
      return;
    }

    if (
      !draft.title.trim() ||
      !draft.task.trim() ||
      draft.questions.some(
        (item) =>
          !item.text.trim() ||
          item.options.some(
            (option) => !option.trim()
          )
      )
    ) {
      setError("Bo‘sh matn yoki javoblarni to‘ldiring.");
      return;
    }

    const selectedMaterials = materials.filter(Boolean);

    if (
      selectedMaterials.some(
        (material) =>
          !/\.(pdf|xlsx?)$/i.test(material.name) ||
          material.size <= 0 ||
          material.size > 20 * 1024 * 1024
      )
    ) {
      setError(
        "PDF yoki Excel fayl tanlang. Har biri 20 MB gacha bo‘lishi kerak."
      );
      return;
    }

    saveLock.current = true;
    setBusy(true);
    setProgress(0);

    try {
      const next = {
        ...draft,
        title: draft.title.trim(),
        duration: Number(draft.duration),
        fileId: String(draft.fileId || "").trim(),
        video: String(draft.video || "").trim(),
      };

      if (file) {
        next.fileId = cloudEnabled
          ? await uploadCloudFile(file, setProgress)
          : await putFile(file);

        next.video = "";
      }

      next.materials = [...(draft.materials || [])];

      for (const material of selectedMaterials) {
        next.materials.push({
          fileId: await putFile(material),
          name: material.name,
          size: material.size,
        });
      }

      const saved = await update((state) => {
        if (
          !state.courses.some(
            (course) => course.id === next.courseId
          )
        ) {
          throw Error(
            "Kurs mavjud emas. Sahifani yangilang."
          );
        }

        const duplicate = state.lessons.find(
          (lesson) =>
            lesson.id !== next.id &&
            (
              (
                next.fileId &&
                lesson.fileId === next.fileId
              ) ||
              (
                !next.fileId &&
                next.video &&
                lesson.video === next.video
              )
            )
        );

        if (duplicate) {
          throw Error(
            `Bu video “${duplicate.title}” darsiga biriktirilgan. ` +
              "Ushbu dars uchun boshqa video tanlang " +
              "yoki videoni olib tashlang."
          );
        }

        const index = state.lessons.findIndex(
          (lesson) => lesson.id === next.id
        );

        if (index < 0) {
          state.lessons.push(next);
        } else {
          state.lessons[index] = next;
        }
      });

      if (saved) {
        setSelectedCourseId(next.courseId);
        setDraft(null);
        notify("Dars saqlandi.");
      }
    } catch (failure) {
      setError(failure.message || "Dars saqlanmadi.");
    } finally {
      saveLock.current = false;
      setBusy(false);
    }
  }

  async function remove(lesson) {
    if (blocked || deleting.current) return;

    const confirmed = window.confirm(
      `“${lesson.title}” darsi va unga tegishli test natijalari, ` +
        "amaliy ishlar, test sessiyalari va progress o‘chirilsinmi? " +
        "Bu amalni ortga qaytarib bo‘lmaydi."
    );

    if (!confirmed) return;

    deleting.current = true;
    setDeletingId(lesson.id);

    try {
      if (cloudEnabled) {
        await command("deleteLesson", {
          lessonId: lesson.id,
        });
      } else {
        const saved = await update((state) => {
          state.lessons = state.lessons.filter(
            (item) => item.id !== lesson.id
          );

          state.attempts = (state.attempts || []).filter(
            (item) => item.lessonId !== lesson.id
          );

          state.submissions = (state.submissions || []).filter(
            (item) => item.lessonId !== lesson.id
          );

          for (
            const [key, session] of Object.entries(
              state.testSessions || {}
            )
          ) {
            if (session?.lessonId === lesson.id) {
              delete state.testSessions[key];
            }
          }

          for (
            const item of Object.values(
              state.progress || {}
            )
          ) {
            if (item && typeof item === "object") {
              delete item[lesson.id];
            }
          }
        });

        if (!saved) return;
      }

      setDraft((previous) =>
        previous?.id === lesson.id
          ? null
          : previous
      );

      notify("Dars muvaffaqiyatli o‘chirildi.");
    } catch (failure) {
      notify(
        failure.message ||
          "Darsni o‘chirishda xatolik yuz berdi."
      );
    } finally {
      deleting.current = false;
      setDeletingId(null);
    }
  }

  function moveCourseLesson(lessonId, direction) {
    if (
      blocked ||
      deleting.current ||
      !selectedCourse
    ) {
      return;
    }

    const courseId = selectedCourse.id;

    update((state) => {
      const courseLessons = state.lessons.filter(
        (lesson) => lesson.courseId === courseId
      );

      const index = courseLessons.findIndex(
        (lesson) => lesson.id === lessonId
      );

      const target = courseLessons[index + direction];

      if (index < 0 || !target) return;

      const firstIndex = state.lessons.findIndex(
        (lesson) => lesson.id === lessonId
      );

      const secondIndex = state.lessons.findIndex(
        (lesson) => lesson.id === target.id
      );

      [
        state.lessons[firstIndex],
        state.lessons[secondIndex],
      ] = [
        state.lessons[secondIndex],
        state.lessons[firstIndex],
      ];
    });
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Kurslar va darslar</h1>
          <p>
            Har bir kursning darslari, testlari va
            materiallarini boshqaring.
          </p>
        </div>

        <div className="button-row">
          <CourseManager />

          {!selectedCourse && (
            <button
              type="button"
              className="primary"
              disabled={blocked || !courses.length}
              onClick={addLesson}
            >
              <Plus size={17} />
              Yangi dars
            </button>
          )}
        </div>
      </div>

      {!selectedCourse ? (
        <section
          className="academy-course-browser"
          aria-label="Kurslar"
        >
          <div className="academy-course-intro">
           

            <span className="academy-course-total">
              {courses.length} ta kurs
            </span>
          </div>

          <div className="academy-course-grid">
            {courses.map((course, index) => {
              const courseLessons = lessons.filter(
                (lesson) => lesson.courseId === course.id
              );

              const videos = courseLessons.filter(
                (lesson) => lesson.fileId || lesson.video
              ).length;

              const questions = courseLessons.reduce(
                (total, lesson) =>
                  total + (lesson.questions?.length || 0),
                0
              );

              const isAI = /\bai\b|sun.?iy/i.test(
                course.title || ""
              );

              const Icon = isAI ? Sparkles : Monitor;

              return (
                <button
                  key={course.id}
                  type="button"
                  className={
                    "academy-course-card " +
                    (
                      isAI
                        ? "academy-course-card--ai"
                        : "academy-course-card--computer"
                    )
                  }
                  disabled={blocked}
                  onClick={() => openCourse(course.id)}
                >
                  <div className="academy-course-card-top">
                    <span className="academy-course-icon">
                      <Icon
                        size={30}
                        strokeWidth={1.7}
                      />
                    </span>

                    <span className="academy-course-number">
                      KURS {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="academy-course-card-body">
                    <h3>{course.title}</h3>

                    <p>
                      {course.description ||
                        "Kursga tegishli videodarslar, testlar va amaliy topshiriqlar."}
                    </p>
                  </div>

                  <div className="academy-course-metrics">
                    <span>
                      <BookOpen size={16} />
                      {courseLessons.length} ta dars
                    </span>

                    <span>
                      <PlayCircle size={16} />
                      {videos} ta video
                    </span>

                    <span>{questions} ta savol</span>
                  </div>

                  <div className="academy-course-card-footer">
                    <span>Darslarni ko‘rish</span>

                    <span className="academy-course-open-icon">
                      <ArrowRight size={20} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {!courses.length && (
            <div className="academy-course-empty">
              <BookOpen size={32} />
              <h3>Hozircha kurs yo‘q</h3>
              <p>
                Yuqoridagi kurs qo‘shish tugmasidan
                foydalaning.
              </p>
            </div>
          )}
        </section>
      ) : (
        <section
          className="academy-course-detail"
          aria-label={selectedCourse.title + " darslari"}
        >
          <button
            type="button"
            className="academy-course-back"
            disabled={blocked}
            onClick={backToCourses}
          >
            <ArrowLeft size={18} />
            Barcha kurslar
          </button>

          <div className="academy-course-detail-heading">
            <div className="academy-course-detail-title">
              <span className="academy-course-detail-icon">
                <BookOpen size={26} />
              </span>

              <div>
                <span className="academy-course-eyebrow">
                  KURS DARSLARI
                </span>

                <h2>{selectedCourse.title}</h2>
                <p>{visibleLessons.length} ta dars</p>
              </div>
            </div>

            <button
              type="button"
              className="primary"
              disabled={blocked}
              onClick={addLesson}
            >
              <Plus size={17} />
              Dars qo‘shish
            </button>
          </div>

          <div className="academy-course-lesson-list">
            {visibleLessons.map((lesson, index) => (
              <article
                className="academy-course-lesson"
                key={lesson.id}
              >
                <span className="academy-course-lesson-number">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div className="academy-course-lesson-info">
                  <h3>{lesson.title}</h3>

                  <div className="academy-course-lesson-meta">
                    <span>{lesson.duration} daqiqa</span>

                    <span>
                      {lesson.questions?.length || 0} ta savol
                    </span>

                    <span
                      className={
                        lesson.fileId || lesson.video
                          ? "academy-course-video-ready"
                          : ""
                      }
                    >
                      <PlayCircle size={14} />

                      {lesson.fileId || lesson.video
                        ? "Video mavjud"
                        : "Video yuklanmagan"}
                    </span>
                  </div>
                </div>

                <div className="academy-course-lesson-actions">
                  <button
                    type="button"
                    aria-label="Darsni yuqoriga ko‘chirish"
                    title="Yuqoriga"
                    disabled={blocked || index === 0}
                    onClick={() =>
                      moveCourseLesson(lesson.id, -1)
                    }
                  >
                    <ArrowUp size={17} />
                  </button>

                  <button
                    type="button"
                    aria-label="Darsni pastga ko‘chirish"
                    title="Pastga"
                    disabled={
                      blocked ||
                      index === visibleLessons.length - 1
                    }
                    onClick={() =>
                      moveCourseLesson(lesson.id, 1)
                    }
                  >
                    <ArrowDown size={17} />
                  </button>

                  <button
                    type="button"
                    aria-label="Darsni tahrirlash"
                    title="Tahrirlash"
                    disabled={blocked}
                    onClick={() => edit(lesson)}
                  >
                    <Pencil size={17} />
                  </button>

                  <button
                    type="button"
                    className="academy-course-lesson-delete"
                    aria-label="Darsni o‘chirish"
                    title="O‘chirish"
                    disabled={blocked}
                    onClick={() => remove(lesson)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {!visibleLessons.length && (
            <div className="academy-course-empty">
              <BookOpen size={34} />
              <h3>Bu kursga hali dars qo‘shilmagan</h3>
              <p>
                “Dars qo‘shish” tugmasi orqali birinchi
                darsni yarating.
              </p>
            </div>
          )}

          <div style={{ marginTop: 24 }}>
            <CourseDeletePanel
              key={selectedCourse.id}
              courseId={selectedCourse.id}
              disabled={blocked || Boolean(draft)}
            />
          </div>
        </section>
      )}

      {draft && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-title"
            className="modal lesson-editor-modal"
          >
            <button
              type="button"
              disabled={busy}
              className="ghost lesson-close-fixed"
              onClick={closeEditor}
              aria-label="Yopish"
            >
              ×
            </button>

            <div className="lesson-editor-scroll">
              <h2 id="edit-title">Darsni sozlash</h2>

              <form onSubmit={save}>
                <label>
                  Kurs

                  <select
                    required
                    disabled={
                      busy ||
                      lessons.some(
                        (lesson) => lesson.id === draft.id
                      )
                    }
                    value={draft.courseId || ""}
                    onChange={(event) =>
                      field("courseId", event.target.value)
                    }
                  >
                    <option value="">Kursni tanlang</option>

                    {courses.map((course) => (
                      <option
                        key={course.id}
                        value={course.id}
                      >
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Dars nomi

                  <input
                    required
                    maxLength={150}
                    disabled={busy}
                    value={draft.title}
                    onChange={(event) =>
                      field("title", event.target.value)
                    }
                  />
                </label>

                <label>
                  Qisqa tavsif

                  <input
                    required
                    disabled={busy}
                    value={draft.description}
                    onChange={(event) =>
                      field("description", event.target.value)
                    }
                  />
                </label>

                <div className="form-grid">
                  <label>
                    Davomiyligi (daqiqa)

                    <input
                      type="number"
                      min="1"
                      max="600"
                      required
                      disabled={busy}
                      value={draft.duration}
                      onChange={(event) =>
                        field("duration", event.target.value)
                      }
                    />
                  </label>

                  <label>
                    Holati

                    <select
                      disabled={busy}
                      value={String(draft.published)}
                      onChange={(event) =>
                        field(
                          "published",
                          event.target.value === "true"
                        )
                      }
                    >
                      <option value="false">Nofaol</option>
                      <option value="true">Faol</option>
                    </select>
                  </label>
                </div>

                <label>
                  Video yuklash (MP4 yoki WebM)

                  <input
                    key={draft.id + ":" + fileInputKey}
                    disabled={busy}
                    type="file"
                    accept=".mp4,.webm,video/mp4,video/webm"
                    onChange={(event) => {
                      fileOwner.current = draft.id;
                      setFile(
                        event.target.files?.[0] || null
                      );
                    }}
                  />
                </label>

                {(draft.fileId || draft.video || file) && (
                  <div className="row small">
                    <span>
                      {file
                        ? file.name
                        : "Saqlangan video mavjud"}
                    </span>

                    <button
                      type="button"
                      className="text-btn"
                      disabled={busy}
                      onClick={clearVideo}
                    >
                      Videoni olib tashlash
                    </button>
                  </div>
                )}

                <label>
                  Yoki to‘g‘ridan-to‘g‘ri HTTPS video URL
                  (MP4/WebM)

                  <input
                    type="url"
                    placeholder="https://example.com/video.mp4"
                    disabled={busy}
                    value={draft.video}
                    onChange={(event) => {
                      const value = event.target.value;

                      setFile(null);
                      fileOwner.current = null;
                      setFileInputKey(
                        (previous) => previous + 1
                      );

                      setDraft((previous) => ({
                        ...previous,
                        video: value,
                        fileId: "",
                      }));
                    }}
                  />
                </label>

                <small className="muted">
                  YouTube sahifa havolasi emas,
                  video fayl manzilini kiriting.
                </small>

                <label>
                  Amaliy vazifa

                  <textarea
                    required
                    disabled={busy}
                    value={draft.task}
                    onChange={(event) =>
                      field("task", event.target.value)
                    }
                  />
                </label>

                <div className="form-group">
                  <label>
                    Qo‘shimcha materiallar
                    (PDF, Excel; har biri 20 MB gacha)
                  </label>

                  {[0, 1, 2].map((index) => (
                    <div
                      key={index}
                      className="material-upload"
                    >
                      <label
                        htmlFor={`lesson-material-${index}`}
                      >
                        {index + 1}-material
                      </label>

                      <input
                        id={`lesson-material-${index}`}
                        type="file"
                        accept=".pdf,.xls,.xlsx"
                        disabled={busy}
                        onChange={(event) => {
                          const selectedFile =
                            event.target.files?.[0] || null;

                          setMaterials((previous) =>
                            previous.map((item, itemIndex) =>
                              itemIndex === index
                                ? selectedFile
                                : item
                            )
                          );

                          event.target.value = "";
                        }}
                      />

                      {materials[index] && (
                        <p>
                          {materials[index].name}
                          {" — "}
                          {(
                            materials[index].size /
                            (1024 * 1024)
                          ).toFixed(2)}{" "}
                          MB

                          <button
                            type="button"
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              setMaterials((previous) =>
                                previous.map((item, itemIndex) =>
                                  itemIndex === index
                                    ? null
                                    : item
                                )
                              )
                            }
                          >
                            Olib tashlash
                          </button>
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {(draft.materials || []).map((material) => (
                  <div
                    className="material-row"
                    key={material.fileId}
                  >
                    <span>{material.name}</span>

                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        field(
                          "materials",
                          draft.materials.filter(
                            (item) =>
                              item.fileId !== material.fileId
                          )
                        )
                      }
                    >
                      Olib tashlash
                    </button>
                  </div>
                ))}

                <h3>Test savollari</h3>

                <button
                  type="button"
                  className="secondary lesson-question-fixed"
                  disabled={busy}
                  onClick={addQuestion}
                >
                  + Savol
                </button>

                {draft.questions.map((item, index) => (
                  <div
                    className="question-editor"
                    key={item.id}
                  >
                    <div className="row">
                      <strong>{index + 1}-savol</strong>

                      <button
                        type="button"
                        className="text-btn"
                        disabled={busy}
                        onClick={() =>
                          field(
                            "questions",
                            draft.questions.filter(
                              (entry) => entry.id !== item.id
                            )
                          )
                        }
                      >
                        O‘chirish
                      </button>
                    </div>

                    <label>
                      Savol matni

                      <input
                        required
                        disabled={busy}
                        value={item.text}
                        onChange={(event) =>
                          question(
                            item.id,
                            "text",
                            event.target.value
                          )
                        }
                      />
                    </label>

                    {item.options.map((option, optionIndex) => (
                      <label
                        className="option-editor"
                        key={optionIndex}
                      >
                        <input
                          aria-label={
                            optionIndex + 1 + "-variant to‘g‘ri"
                          }
                          type="radio"
                          name={"correct-" + item.id}
                          disabled={busy}
                          checked={item.correct === optionIndex}
                          onChange={() =>
                            question(
                              item.id,
                              "correct",
                              optionIndex
                            )
                          }
                        />

                        <input
                          aria-label={optionIndex + 1 + "-javob"}
                          required
                          disabled={busy}
                          placeholder={
                            optionIndex + 1 + "-variant"
                          }
                          value={option}
                          onChange={(event) =>
                            question(
                              item.id,
                              "options",
                              item.options.map((value, answerIndex) =>
                                answerIndex === optionIndex
                                  ? event.target.value
                                  : value
                              )
                            )
                          }
                        />
                      </label>
                    ))}

                    <small>
                      To‘g‘ri javob yonidagi doirani belgilang.
                    </small>
                  </div>
                ))}

                {busy && file && (
                  <p role="status">
                    Video yuklanmoqda: {progress}%
                  </p>
                )}

                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="primary"
                  disabled={busy || saving}
                >
                  <Upload size={16} />
                  {busy ? "Saqlanmoqda…" : "Darsni saqlash"}
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </>
  );
}