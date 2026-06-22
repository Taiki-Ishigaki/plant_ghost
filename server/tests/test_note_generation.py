from app.note_generation import generate_observation_note
from app.schemas import ChangeEvent, ImageSize, ViewAlignment


def make_alignment(confidence_score: float = 0.9) -> ViewAlignment:
    return ViewAlignment(
        method="test",
        confidence_score=confidence_score,
        mean_abs_diff=20.0,
        normalized_diff=0.08,
        resized_to=ImageSize(width=100, height=80),
    )


def test_generates_concise_observed_change_note_for_high_confidence() -> None:
    note = generate_observation_note(
        view_alignment=make_alignment(0.93),
        changes=[
            ChangeEvent(
                part="changed_region_1",
                type="localized_appearance_change",
                amount_px=7200,
                confidence="high",
                description_ja="変化領域があります。",
            )
        ],
    )

    assert "変化が見られます" in note.text_ja
    assert "確認するとよさそうです" in note.text_ja
    assert "病" not in note.text_ja
    assert "原因" not in note.text_ja


def test_mentions_reference_value_for_medium_confidence_change() -> None:
    note = generate_observation_note(
        view_alignment=make_alignment(0.86),
        changes=[
            ChangeEvent(
                part="scene",
                type="appearance_change",
                amount_px=30,
                confidence="medium",
                description_ja="平均画素差があります。",
            )
        ],
    )

    assert "参考値として確認してください" in note.text_ja


def test_mentions_viewpoint_uncertainty_for_low_alignment_confidence() -> None:
    note = generate_observation_note(
        view_alignment=make_alignment(0.62),
        changes=[
            ChangeEvent(
                part="changed_region_1",
                type="localized_appearance_change",
                amount_px=9000,
                confidence="high",
                description_ja="大きな変化領域があります。",
            )
        ],
    )

    assert "視点ずれの影響がある可能性" in note.text_ja
    assert "参考値として確認してください" in note.text_ja
