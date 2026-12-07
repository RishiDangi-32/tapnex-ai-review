import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CTA_SHIMMER_ANIMATE,
  CTA_SHIMMER_TRANSITION,
  REDUCED_TRANSITION,
  SPRING_DEFAULT,
  SPRING_SNAPPY,
  TAB_GLIDER_ID,
  getReviewCardEntranceVariants,
  getTabPanelVariants,
  useCanHover,
} from '../motion.js';
import { MoodPicker } from './MoodPicker.jsx';
import { ReviewPreview } from './ReviewPreview.jsx';
import { SuccessView } from './SuccessView.jsx';
import { TopicChips } from './TopicChips.jsx';
import { WriteTab } from './WriteTab.jsx';

export function ReviewCard({ composer, isDesktop }) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();
  const {
    t,
    googleReviewUrl,
    aiAvailable,
    polishing,
    polishWriteWithAi,
    tab,
    setTab,
    mood,
    selectMood,
    topicOptions,
    selectedTopics,
    toggleTopic,
    reword,
    rewordRotation,
    quickError,
    composedQuickText,
    displayedQuickText,
    isTyping,
    writeRating,
    setWriteRating,
    writeText,
    setWriteText,
    appendStarterPhrase,
    qualityInfo,
    isSubmitted,
    submittedReview,
    copiedOk,
    redirectOpened,
    submitQuickReview,
    submitWriteReview,
    copyAgain,
    startOver,
    progress,
  } = composer;

  return (
    <motion.section
      className="vr-area-review"
      variants={getReviewCardEntranceVariants(isDesktop, reduced)}
    >
      <div className="vr-card vr-review-card">
        {/* 3-Segment Spring scaleX Progress Bar */}
        <div className="vr-progress-wrap">
          <div className="vr-progress-meta">
            <span className="vr-progress-label">{progress.label}</span>
            <span className="vr-progress-count">{progress.step} / 3</span>
          </div>
          <div className="vr-progress-segments" aria-hidden="true">
            {[1, 2, 3].map((segNum) => {
              const filled = segNum <= progress.step;
              return (
                <div key={segNum} className="vr-progress-seg">
                  <motion.div
                    className="vr-progress-seg-fill"
                    initial={false}
                    animate={{ scaleX: filled ? 1 : 0 }}
                    transition={reduced ? REDUCED_TRANSITION : SPRING_DEFAULT}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!isSubmitted ? (
            <motion.div
              key="form-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: reduced ? 0 : -10, transition: { duration: reduced ? 0.01 : 0.18 } }}
            >
              {/* Tabs with shared layoutId="tab-glider" */}
              <div className="vr-tabs-track" role="tablist">
                {[
                  { id: 'quick', icon: '⚡', label: t.tabQuick },
                  { id: 'write', icon: '✍️', label: t.tabWrite },
                ].map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className="vr-tab-btn"
                      onClick={() => setTab(item.id)}
                    >
                      {active && (
                        <motion.span
                          layoutId={TAB_GLIDER_ID}
                          className="vr-tab-glider"
                          transition={reduced ? REDUCED_TRANSITION : SPRING_SNAPPY}
                        />
                      )}
                      <span aria-hidden="true">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                {tab === 'quick' ? (
                  <motion.div
                    key="quick-tab"
                    role="tabpanel"
                    className="vr-tab-panel"
                    variants={getTabPanelVariants(reduced)}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <MoodPicker t={t} mood={mood} onSelectMood={selectMood} />

                    <TopicChips
                      t={t}
                      mood={mood}
                      topics={topicOptions}
                      selectedTopics={selectedTopics}
                      onToggleTopic={toggleTopic}
                    />

                    <ReviewPreview
                      t={t}
                      mood={mood}
                      composedText={composedQuickText}
                      displayedText={displayedQuickText}
                      isTyping={isTyping}
                      rewordRotation={rewordRotation}
                      onReword={reword}
                    />

                    {quickError && (
                      <div className="vr-inline-alert" role="alert">
                        {quickError}
                      </div>
                    )}

                    {/* Sticky Mobile CTA Dock / Desktop CTA */}
                    <div className="vr-cta-dock">
                      <motion.button
                        type="button"
                        className="vr-cta-btn"
                        onClick={submitQuickReview}
                        whileHover={canHover && !reduced ? 'hover' : undefined}
                        whileTap={!reduced ? { scale: 0.985 } : undefined}
                        variants={{
                          hover: { y: -2 },
                        }}
                      >
                        {!reduced && (
                          <motion.span
                            className="vr-cta-shimmer"
                            aria-hidden="true"
                            animate={CTA_SHIMMER_ANIMATE}
                            transition={CTA_SHIMMER_TRANSITION}
                          />
                        )}
                        <span>{t.quickCta}</span>
                        <motion.svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          variants={{
                            hover: { x: 4 },
                          }}
                          transition={SPRING_SNAPPY}
                        >
                          <path d="M5 12h14" />
                          <path d="m12 5 7 7-7 7" />
                        </motion.svg>
                      </motion.button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="write-tab"
                    role="tabpanel"
                    className="vr-tab-panel"
                    variants={getTabPanelVariants(reduced)}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <WriteTab
                      t={t}
                      rating={writeRating}
                      onRate={setWriteRating}
                      text={writeText}
                      onChangeText={setWriteText}
                      onAppendStarter={appendStarterPhrase}
                      qualityInfo={qualityInfo}
                      aiAvailable={aiAvailable}
                      polishing={polishing}
                      onPolishWithAi={polishWriteWithAi}
                      onSubmit={submitWriteReview}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ) : (
            <SuccessView
              t={t}
              googleReviewUrl={googleReviewUrl}
              submittedReview={submittedReview}
              copiedOk={copiedOk}
              redirectOpened={redirectOpened}
              onCopyAgain={copyAgain}
              onStartOver={startOver}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
