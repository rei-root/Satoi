"""Ошибки разговора: что показывают пользователю вместо кодов."""

MODULE = "tests/js/unit/errors.mjs"


def test_known_failures_have_their_own_explanation(js):
    report = js(MODULE, "run")
    assert report["unauthorized"]["detailKey"] == "errorKeyRejected"
    assert report["forbidden"]["detailKey"] == "errorKeyRejected"
    assert report["notFound"]["detailKey"] == "errorKeyNotFound"
    assert report["tooLarge"]["detailKey"] == "errorKeyPayload"
    assert report["rateLimit"]["detailKey"] == "errorKeyRateLimit"
    assert report["provider"]["detailKey"] == "errorKeyProvider"
    assert report["network"]["detailKey"] == "errorKeyNetwork"
    assert report["empty"]["detailKey"] == "errorKeyEmpty"


def test_every_explanation_starts_with_the_stop_notice(js):
    report = js(MODULE, "run")
    for key, value in report.items():
        assert value["titleKey"] == "errorStopped"


def test_unknown_failure_gets_a_general_explanation(js):
    report = js(MODULE, "run")
    assert report["unknown"]["detailKey"] == "errorKeyGeneric"
    assert report["plainError"]["detailKey"] == "errorKeyGeneric"


def test_images_the_model_cannot_use_are_explained(js):
    report = js(MODULE, "run")
    assert report["imageNotSupported"]["detailKey"] == "errorKeyUnsupported"


def test_a_rejected_request_with_images_says_so(js):
    report = js(MODULE, "run")
    assert report["imagesRejected"]["detailKey"] == "errorKeyImages"
    assert report["imagesRejectedWithoutImages"]["detailKey"] == "errorKeyGeneric"
