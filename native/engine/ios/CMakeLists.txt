cmake_minimum_required(VERSION 3.8)

set(CMAKE_SYSTEM_NAME iOS)
set(APP_NAME "yichuandaodi"  CACHE STRING "Project Name")

project(${APP_NAME} CXX)

set(CC_PROJECT_DIR ${CMAKE_CURRENT_LIST_DIR})
set(CC_UI_RESOURCES)
set(CC_PROJ_SOURCES)
set(CC_ASSET_FILES)
set(CC_COMMON_SOURCES)
set(CC_ALL_SOURCES)

include(${CC_PROJECT_DIR}/../common/CMakeLists.txt)
set(EXECUTABLE_NAME ${APP_NAME}-mobile)

list(APPEND CC_UI_RESOURCES
    ${CC_PROJECT_DIR}/PrivacyInfo.xcprivacy
)

list(APPEND CC_PROJ_SOURCES
    ${CC_PROJECT_DIR}/bridge/IOSHapticManager.h
    ${CC_PROJECT_DIR}/bridge/IOSHapticManager.mm
    ${CC_PROJECT_DIR}/bridge/IOSPlatformBridge.h
    ${CC_PROJECT_DIR}/bridge/IOSPlatformBridge.mm
)

cc_ios_before_target(${EXECUTABLE_NAME})
add_executable(${EXECUTABLE_NAME} ${CC_ALL_SOURCES})
cc_ios_after_target(${EXECUTABLE_NAME})

target_include_directories(${EXECUTABLE_NAME} PRIVATE
    ${CC_PROJECT_DIR}/bridge
)
