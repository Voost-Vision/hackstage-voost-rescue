import XCTest

@MainActor
final class VoostUITests: XCTestCase {
    private let app = XCUIApplication()
    private var web: XCUIElement { app.webViews.firstMatch }

    private enum Status: String, CaseIterable {
        case sent = "Livrare neconfirmată"
        case received = "Primire confirmată"
        case taken = "Preluare confirmată"

        var orbitTitle: String {
            switch self {
            case .sent: return "Aștept confirmarea"
            case .received: return "Alertă primită"
            case .taken: return "Alertă preluată"
            }
        }
    }

    private func capture(_ name: String, afterTransition: Bool = false) {
        // WebKit and UIKit can expose new labels before the transition is painted.
        if afterTransition { RunLoop.current.run(until: Date().addingTimeInterval(0.7)) }
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func require(_ element: XCUIElement) {
        if !element.exists && !element.waitForExistence(timeout: 10) {
            capture("Eroare")
            XCTFail("Lipsește \(element)\n\(app.debugDescription)")
        }
    }

    // Leave room for the sticky header and the name above each phone status.
    private func reveal(_ element: XCUIElement, range: ClosedRange<CGFloat> = 0.32...0.76) {
        require(element)
        let viewport = web.frame
        for _ in 0..<8 {
            let y = (element.frame.midY - viewport.minY) / viewport.height
            if range.contains(y) && element.isHittable { return }
            let start = web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            let delta = max(-0.4, min(0.4, ((range.lowerBound + range.upperBound) / 2 - y) * 0.6))
            let end = start.withOffset(CGVector(dx: 0, dy: delta * viewport.height))
            let before = element.frame
            start.press(forDuration: 0.05, thenDragTo: end,
                        withVelocity: abs(delta) < 0.4 ? .slow : .fast, thenHoldForDuration: 0.2)
            if element.frame == before { break }
        }
        XCTAssertTrue(element.isHittable, "Inaccesibil pe ecran: \(element)")
    }

    private func tap(_ label: String) {
        // WebKit exposes a button with aria-haspopup="dialog" as Other on iOS 27.2.
        let button = label == "Trimite în doi pași"
            ? web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
            : web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
        reveal(button, range: 0.12...0.95)
        button.tap()
    }

    private func desk(_ label: String, _ name: String) {
        let total = web.staticTexts[label]
        reveal(total, range: 0.18...0.42)
        capture(name)
    }

    private func openOrbit(_ phone: String) {
        tap("Deschide Orbită · \(phone)")
        require(web.buttons["Înapoi la probă"])
        require(web.staticTexts["Telefon \(phone)"])
        require(web.staticTexts.matching(NSPredicate(format: "label ENDSWITH[c] %@", "Simulare")).firstMatch)
    }

    // WebKit can include the timestamp in a confirmed step's label.
    private func orbitStep(_ step: String, confirmed: Bool) -> XCUIElement {
        let label = step + (confirmed ? " confirmată" : " neconfirmată")
        return web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
    }

    private func checkOrbit(_ status: Status, _ phone: String, _ name: String) {
        require(web.staticTexts[status.orbitTitle])
        for (step, confirmed) in [("Primire", status != .sent), ("Preluare", status == .taken)] {
            require(orbitStep(step, confirmed: confirmed))
            XCTAssertFalse(orbitStep(step, confirmed: !confirmed).exists, "Stări contradictorii pe \(phone) · \(step)")
        }
        capture("\(name)-orbita-\(phone)", afterTransition: status == .sent)
        let back = web.buttons["Înapoi la probă"]
        XCTAssertTrue(back.isHittable)
        back.tap()
        let panel = web.buttons["Deschide Orbită · \(phone)"]
        if !panel.exists && !panel.waitForExistence(timeout: 1.5) && back.isHittable {
            print("Orbită · repet atingerea pentru \(name) · \(phone)")
            back.tap()
        }
        require(panel)
    }

    private func sendFromOrbit() {
        openOrbit("A")
        require(web.staticTexts["Ai nevoie de ajutor?"])
        let sos = web.buttons.matching(NSPredicate(format: "label CONTAINS %@", "SOS")).firstMatch
        require(sos)
        capture("02-orbita-A-SOS")
        sos.press(forDuration: 2.5)
        checkOrbit(.sent, "A", "03-fara-releu")

        openOrbit("B")
        require(web.staticTexts["Ai nevoie de ajutor?"])
        tap("Trimite în doi pași")
        tap("Renunță")
        require(web.staticTexts["Ai nevoie de ajutor?"])
        tap("Trimite în doi pași")
        require(web.staticTexts["Trimiți alerta de exercițiu?"])
        capture("02-orbita-B-dialog")
        tap("Trimite alerta SOS")
        checkOrbit(.sent, "B", "03-fara-releu")
    }

    private func phones(_ a: Status, _ b: Status, _ name: String) {
        let statuses = web.staticTexts.matching(NSPredicate(format: "label IN %@",
            Status.allCases.map(\.rawValue)))
        let states = [a, b]
        let expected = states.map(\.rawValue)
        let ready = NSPredicate { _, _ in
            statuses.allElementsBoundByIndex.map(\.label) == expected
        }
        let wait = XCTNSPredicateExpectation(predicate: ready, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [wait], timeout: 10), .completed,
                       "A și B trebuie să arate \(expected)\n\(web.debugDescription)")
        // Check the card boundaries too, so a response delivered to B cannot pass for A.
        let headers = ["Telefon A", "Telefon B", "Dispecerat"].map { web.staticTexts[$0] }
        for (i, phone) in ["A", "B"].enumerated() {
            let status = statuses.element(boundBy: i)
            reveal(status)
            XCTAssertGreaterThan(status.frame.midY, headers[i].frame.midY)
            XCTAssertLessThan(status.frame.midY, headers[i + 1].frame.midY)
            XCTAssertEqual(status.label, expected[i])
            capture("\(name)-\(phone)")
            // Return to the same scroll position before moving to the next card.
            if states[i] != .sent {
                openOrbit(phone)
                checkOrbit(states[i], phone, name)
            }
        }
    }

    func testPreluareSelectiva() {
        continueAfterFailure = false
        app.launch()
        require(web.staticTexts["Alege rolul"])
        capture("01-roluri", afterTransition: true)
        tap("Simulare locală")
        require(web.staticTexts["Releu oprit"])
        capture("02-simulare", afterTransition: true)
        sendFromOrbit()
        phones(.sent, .sent, "03-fara-releu")
        desk("0 cazuri · 0 preluate", "04-dispecerat-gol")

        tap("Pornește releul")
        phones(.received, .received, "05-primire")
        require(web.staticTexts["2 cazuri · 0 preluate"])
        tap("Oprește releul")
        require(web.staticTexts["Releu oprit"])
        tap("Preiau cazul A")
        desk("2 cazuri · 1 preluat", "06-preluare-in-pauza")
        require(web.buttons["Preiau cazul B"])
        XCTAssertFalse(web.buttons["Preiau cazul A"].exists)
        phones(.received, .received, "07-pauza")

        tap("Pornește releul")
        phones(.taken, .received, "08-reconectare")
        desk("2 cazuri · 1 preluat", "09-dispecerat")
        require(web.buttons["Preiau cazul B"])
        app.terminate()
        app.launch()
        phones(.taken, .received, "10-redeschidere")
        require(web.staticTexts["2 cazuri · 1 preluat"])

        tap("Resetare")
        let alert = app.alerts["Resetare exercițiu"]
        require(alert)
        capture("11-confirmare", afterTransition: true)
        alert.buttons["Șterge"].tap()
        require(web.staticTexts["Alege rolul"])
        capture("12-resetare", afterTransition: true)
        tap("Simulare locală")
        require(web.staticTexts["Releu oprit"])
        require(web.buttons["Trimite alerta A"])
        require(web.buttons["Trimite alerta B"])
        desk("0 cazuri · 0 preluate", "13-runda-noua")

        // Exercise the original send buttons too, in the fresh local round.
        tap("Trimite alerta A")
        tap("Trimite alerta B")
        phones(.sent, .sent, "14-trimitere-panou")
        require(web.staticTexts["0 cazuri · 0 preluate"])
    }
}
