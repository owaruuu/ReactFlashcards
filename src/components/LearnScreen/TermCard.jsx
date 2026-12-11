import CardAnswerSection from "./CardAnswerSection.jsx";
import AnswerHistoryBar from "./AnswerHistoryBar";
import KeyHint from "../Misc/KeyHint";

const TermCard = (props) => {
    const level = props.level;
    // console.log("🚀 ~ TermCard ~ level:", level);

    return (
        <div className={`termCard ${props.old ? "old" : ""} ${props.state === "highlighted" ? "gold" : props.state === "muted" ? "muted" : ""}`}>
            <div className="term">
                {level && <AnswerHistoryBar history={level.history} />}
                {level && <div className="points">nivel:{level.level}</div>}
                <span>{props.term}</span>
            </div>
            <div className="divider"></div>
            <div className="answerSection">
                {props.showAnswer && (
                    <CardAnswerSection
                        answerText={props.answer}
                        japExampleSentence={props.japSentence}
                        espExampleSentence={props.espSentence}
                    />
                )}

                {!props.showAnswer && (
                    <>
                        
                        <div
                            className="clickReveal"
                            onClick={props.answerFunction}
                        >
                            <span>Haz click para ver la respuesta</span>
                            
                        </div>
                        {/* P-007 Part B: instant hint for hard terms —
                            whole answer rendered, non-revealed part
                            masked; the click prompt stays visible */}
                        {props.answerHint && (
                            <p className="answerHint">{props.answerHint}</p>
                        )}
                        <KeyHint hint={props.revealHint} />
                    </>
                )}
            </div>
        </div>
    );
};

export default TermCard;
