from .schemas import ChangeEvent, ObservationNote, ViewAlignment


def generate_observation_note(
    view_alignment: ViewAlignment,
    changes: list[ChangeEvent],
) -> ObservationNote:
    if not changes:
        return ObservationNote(
            text_ja="前回と比べて、明確な変化はまだ確認できません。撮影位置をそろえて確認するとよさそうです。"
        )

    primary_change = largest_change(changes)
    location = location_phrase(primary_change)
    magnitude = magnitude_phrase(primary_change)
    uncertainty = uncertainty_phrase(view_alignment, changes)

    text = f"前回と比べて、{location}に{magnitude}変化が見られます。"
    if uncertainty:
        text += uncertainty
    else:
        text += "同じ条件で再度確認するとよさそうです。"

    return ObservationNote(text_ja=text)


def largest_change(changes: list[ChangeEvent]) -> ChangeEvent:
    return max(changes, key=lambda change: change.amount_px or 0)


def location_phrase(change: ChangeEvent) -> str:
    if change.part.startswith("changed_region_"):
        return "検出された領域"

    if change.part == "scene":
        return "画像全体"

    if change.part == "image_frame":
        return "画像フレーム"

    return change.part


def magnitude_phrase(change: ChangeEvent) -> str:
    amount = change.amount_px or 0

    if amount >= 5000:
        return "比較的大きな"

    if amount >= 500:
        return "中程度の"

    return "小さな"


def uncertainty_phrase(view_alignment: ViewAlignment, changes: list[ChangeEvent]) -> str:
    has_uncertain_change = any(change.confidence in {"low", "medium"} for change in changes)

    if view_alignment.confidence_score < 0.75:
        return "視点ずれの影響がある可能性があるため、細かな差分は参考値として確認してください。"

    if has_uncertain_change:
        return "検出の確信度が十分でない部分があるため、参考値として確認してください。"

    return ""
