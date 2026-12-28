APP := build/iPhone 4.app
CONTENTS = $(APP)/Contents
SWIFT_FLAGS := -swift-version 5 -target $(shell uname -m)-apple-macosx13.0 -module-cache-path .build/modules
SOURCES := $(wildcard Sources/*.swift)
.PHONY: build run test package icon site

site:
	bash Scripts/BuildSite.sh build/site

build: FLAGS := -O
build: package

test: APP := build/Verification/iPhone 4.app
test: FLAGS := -D DEBUG
test: SOURCES += Tests/SmokeTest.swift
test: package
	"$(CONTENTS)/MacOS/iPhone 4" --verify $(TEST_OPTIONS)

package:
	mkdir -p "$(CONTENTS)/MacOS" "$(CONTENTS)/Resources" .build/modules
	swiftc $(SWIFT_FLAGS) $(FLAGS) $(SOURCES) -o "$(CONTENTS)/MacOS/iPhone 4"
	cp Resources/Info.plist "$(CONTENTS)"
	cp Resources/Device.icns "$(CONTENTS)/Resources"
	rsync -a --delete --exclude=.DS_Store Web/ "$(CONTENTS)/Resources/Web/"
	codesign --force --sign - "$(APP)"

run: build
	-pkill -x "iPhone 4" 2>/dev/null || true
	open "$(APP)"

icon: test
	swift -module-cache-path .build/modules Scripts/MakeIcon.swift
	iconutil -c icns build/Device.iconset -o Resources/Device.icns
